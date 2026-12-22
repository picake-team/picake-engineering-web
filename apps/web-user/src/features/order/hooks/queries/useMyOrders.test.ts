import { describe, expect, it, vi } from "vitest";

vi.mock("@/apps/web-user/common/store/auth.store", () => ({ useAuthStore: () => ({}) }));

import { myOrdersSortBy } from "@/apps/web-user/features/order/hooks/queries/useMyOrders";

describe("myOrdersSortBy", () => {
  it("지난 예약은 픽업 늦은 순으로 서버에 묻는다(만든 순으로 10건씩 받아 다시 세우면 순서가 바뀌고 거르기가 빠졌다, 12-23)", () => {
    expect(myOrdersSortBy("PAST")).toBe("PICKUP_DESC");
  });

  it("다가오는 예약은 그대로 만든 순(홈 카드·입금 안내 순서를 바꾸지 않음)", () => {
    expect(myOrdersSortBy("UPCOMING")).toBe("LATEST");
    expect(myOrdersSortBy()).toBe("LATEST");
  });
});
