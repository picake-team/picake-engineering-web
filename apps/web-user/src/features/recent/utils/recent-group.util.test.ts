import { describe, expect, it } from "vitest";

import type { RecentProduct } from "@/apps/web-user/features/recent/apis/recent.api";
import { groupRecentProductsByViewedDate } from "@/apps/web-user/features/recent/utils/recent-group.util";

const product = (id: string, viewedAt: string | undefined, updatedAt: string) =>
  ({ id, viewedAt, updatedAt }) as unknown as RecentProduct;

describe("groupRecentProductsByViewedDate", () => {
  it("상품을 고친 날이 아니라 손님이 본 날로 묶는다(오늘 본 상품이 지난 날짜 아래 나오던 것, 12-23)", () => {
    const groups = groupRecentProductsByViewedDate([
      product("a", "2026-12-23T03:00:00.000Z", "2026-11-03T03:00:00.000Z"),
      product("b", "2026-12-23T02:00:00.000Z", "2026-12-20T03:00:00.000Z"),
      product("c", "2026-12-21T03:00:00.000Z", "2026-12-22T03:00:00.000Z"),
    ]);

    expect(groups.map((g) => [g.date, g.items.map((p) => p.id)])).toEqual([
      ["2026.12.23", ["a", "b"]],
      ["2026.12.21", ["c"]],
    ]);
  });

  it("본 시각이 없는 예전 서버 응답이면 updatedAt으로 묶는다", () => {
    const groups = groupRecentProductsByViewedDate([
      product("a", undefined, "2026-12-20T03:00:00.000Z"),
    ]);
    expect(groups.map((g) => g.date)).toEqual(["2026.12.20"]);
  });
});
