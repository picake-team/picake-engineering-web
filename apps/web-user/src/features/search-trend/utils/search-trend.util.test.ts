import { describe, expect, it } from "vitest";
import {
  formatTrendBasis,
  visibleTrendItems,
} from "@/apps/web-user/features/search-trend/utils/search-trend.util";
import type { SearchTrendItem } from "@/apps/web-user/features/search-trend/types/search-trend.type";

const item = (rank: number, label = `말${rank}`): SearchTrendItem => ({
  rank,
  label,
  query: label,
  change: "same",
});

describe("visibleTrendItems", () => {
  it("받지 못했거나 비면 빈 목록", () => {
    expect(visibleTrendItems(null)).toEqual([]);
    expect(visibleTrendItems(undefined)).toEqual([]);
    expect(visibleTrendItems({ basedOn: null, items: [] })).toEqual([]);
  });

  it("순위대로 10개까지, 빈 말·이상한 순위는 뺀다", () => {
    const items = [
      item(3),
      item(1),
      item(0),
      item(2, " "),
      ...Array.from({ length: 10 }, (_, i) => item(i + 4)),
    ];
    const visible = visibleTrendItems({ basedOn: "2026-12-12", items });
    expect(visible.map((v) => v.rank)).toEqual([1, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
});

describe("formatTrendBasis", () => {
  it("월.일 기준", () => {
    expect(formatTrendBasis("2026-12-13")).toBe("12.13 기준");
    expect(formatTrendBasis("2027-01-05")).toBe("01.05 기준");
  });

  it("날짜를 모르면 null", () => {
    expect(formatTrendBasis(null)).toBeNull();
    expect(formatTrendBasis("어제")).toBeNull();
  });
});
