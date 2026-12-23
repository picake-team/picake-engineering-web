import { beforeEach, describe, expect, it, vi } from "vitest";

const getOrders = vi.fn();
vi.mock("@/apps/web-seller/features/order/apis/order.api", () => ({
  orderApi: { getOrders: (...args: unknown[]) => getOrders(...args) },
}));

import {
  CALENDAR_ORDERS_PAGE_SIZE,
  fetchPickupRangeOrders,
} from "@/apps/web-seller/features/order/hooks/queries/useOrderQuery";

const page = (ids: string[], hasNext: boolean, currentPage: number) => ({
  data: ids.map((id) => ({ id })),
  meta: { currentPage, hasNext },
});

describe("fetchPickupRangeOrders — 캘린더·홈 이번 주·주문서 인쇄의 픽업 기간 주문", () => {
  beforeEach(() => getOrders.mockReset());

  it("그 기간 주문이 한 쪽(200건)을 넘으면 다음 쪽을 이어 받아 모두 합친다(전에는 첫 200건만 — 12-23)", async () => {
    getOrders
      .mockResolvedValueOnce(page(["a", "b"], true, 1))
      .mockResolvedValueOnce(page(["c"], false, 2));

    const result = await fetchPickupRangeOrders("store-1", "2026-12-01", "2026-12-31");

    expect(result.data.map((o) => o.id)).toEqual(["a", "b", "c"]);
    expect(getOrders).toHaveBeenCalledTimes(2);
    expect(getOrders.mock.calls[1][0]).toMatchObject({
      page: 2,
      limit: CALENDAR_ORDERS_PAGE_SIZE,
      storeId: "store-1",
      pickupStartDate: "2026-12-01",
      pickupEndDate: "2026-12-31",
    });
  });

  it("이어 받는 사이 새 예약이 와 같은 주문이 두 쪽에 걸쳐 와도 한 번만 센다(12-23 검토)", async () => {
    getOrders
      .mockResolvedValueOnce(page(["a", "b"], true, 1))
      .mockResolvedValueOnce(page(["b", "c"], false, 2));
    const result = await fetchPickupRangeOrders("store-1", "2026-12-01", "2026-12-31");
    expect(result.data.map((o) => o.id)).toEqual(["a", "b", "c"]);
  });

  it("한 쪽이면 한 번만 부른다", async () => {
    getOrders.mockResolvedValueOnce(page(["a"], false, 1));
    const result = await fetchPickupRangeOrders("store-1", "2026-12-24", "2026-12-24");
    expect(result.data).toHaveLength(1);
    expect(getOrders).toHaveBeenCalledTimes(1);
  });
});
