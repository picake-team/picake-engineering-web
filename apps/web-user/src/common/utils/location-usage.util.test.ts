import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/apps/web-user/common/store/auth.store";
import { recordLocationUsage } from "@/apps/web-user/common/utils/location-usage.util";
import { reverseGeocode } from "@/apps/web-user/common/utils/kakao-geocode.util";

const fetchMock = vi.fn();
const usageCalls = () =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/v1/consumer/location-usage"));

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(Response.json({ documents: [] }));
  vi.stubGlobal("fetch", fetchMock);
  useAuthStore.setState({ accessToken: null, isAuthenticated: false });
});
afterEach(() => vi.unstubAllGlobals());

describe("위치 이용 기록(위치정보법 제16조 ②)", () => {
  it("로그인한 손님이면 무엇에 썼는지만 보내고 좌표는 보내지 않는다", () => {
    useAuthStore.setState({ accessToken: "token", isAuthenticated: true });
    recordLocationUsage("MAP");
    const [, init] = usageCalls()[0] as [string, RequestInit];
    expect(init.headers).toMatchObject({ Authorization: "Bearer token" });
    expect(JSON.parse(init.body as string)).toEqual({ purpose: "MAP" });
  });

  it("로그인하지 않았으면 남기지 않는다", () => {
    recordLocationUsage("MAP");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("내 위치로 동네 이름을 찾을 때 남기고, 기록이 실패해도 동네는 찾는다", async () => {
    useAuthStore.setState({ accessToken: "token", isAuthenticated: true });
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/location-usage")) throw new Error("network");
      return Response.json({
        documents: [
          {
            region_type: "B",
            region_1depth_name: "서울특별시",
            region_2depth_name: "마포구",
            region_3depth_name: "연남동",
          },
        ],
      });
    });
    await expect(reverseGeocode(37.5665, 126.978)).resolves.toBe("서울특별시 마포구");
    expect(usageCalls()).toHaveLength(1);
    expect(JSON.parse(usageCalls()[0]![1].body)).toEqual({ purpose: "AREA_NAME" });
  });
});
