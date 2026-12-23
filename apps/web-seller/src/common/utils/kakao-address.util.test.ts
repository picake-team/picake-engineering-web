import { describe, expect, it, vi } from "vitest";
import { findCoordinates, toStoreAddress } from "@/apps/web-seller/common/utils/kakao-address.util";

const HERE = { latitude: 37.55, longitude: 126.91 };

describe("주소 → 스토어 위치", () => {
  it("도로명이 지도에 없으면 지번으로 찾는다", async () => {
    const search = vi.fn(async (q: string) => (q.includes("망원동") ? HERE : null));
    await expect(
      findCoordinates(["서울 마포구 새길 1", "서울 마포구 망원동 1-1"], search),
    ).resolves.toEqual(HERE);
    expect(search).toHaveBeenCalledTimes(2);
  });

  it("연결이 끊기면 한 번 더 묻고, 끝내 못 찾으면 null", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const once = vi.fn().mockRejectedValueOnce(new Error("끊김")).mockResolvedValue(HERE);
    await expect(findCoordinates(["서울 마포구 망원로 1"], once)).resolves.toEqual(HERE);
    const never = vi.fn().mockRejectedValue(new Error("끊김"));
    await expect(findCoordinates(["서울 마포구 망원로 1", ""], never)).resolves.toBeNull();
    expect(never).toHaveBeenCalledTimes(2);
  });

  it("지번 줄을 골라 도로명이 비어 와도 고른 주소로 채운다(서버는 빈 도로명을 받지 않음)", async () => {
    const jibun = "서울 마포구 망원동 1-1";
    await expect(
      toStoreAddress(
        { zonecode: "04001", address: jibun, roadAddress: "", jibunAddress: jibun },
        async () => HERE,
      ),
    ).resolves.toEqual({ address: jibun, roadAddress: jibun, zonecode: "04001", ...HERE });
  });
});
