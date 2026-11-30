import { describe, expect, it } from "vitest";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import { ALL_REGIONS_RESULT } from "@/apps/web-user/common/utils/region-label.util";

describe("창 밖 동네 바꾸기 요청(requestRegionChoice)", () => {
  it("처리해서 지운 뒤 다시 요청해도 새 번호가 붙는다(홈 동네 칸 → 전체 지역 보기)", () => {
    const store = useUserCurrentLocationStore.getState();
    store.requestRegionChoice(
      { label: "송파구", storeCount: 0, depth1Label: "서울", selectedLabels: ["송파구"] },
      "home_region",
    );
    const first = useUserCurrentLocationStore.getState().regionChoiceRequest?.seq;
    // RegionController가 처리한 뒤 지운다
    store.clearRegionChoiceRequest();
    store.requestRegionChoice(ALL_REGIONS_RESULT, "search");
    const second = useUserCurrentLocationStore.getState().regionChoiceRequest;
    expect(first).toBeDefined();
    expect(second?.seq).toBeGreaterThan(first ?? 0);
    expect(second?.entryPoint).toBe("search");
  });
});
