import { describe, expect, it } from "vitest";
import {
  formatTrendBasis,
  productNamesMatch,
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

describe("productNamesMatch (요즘 뜨는 검색어로 왔을 때 상품 탭에 둘지, 12-14)", () => {
  it("케이크를 빼고 상품 이름에 그 말이 있으면 맞다(띄어쓰기는 보지 않음)", () => {
    expect(productNamesMatch(["생크림 케이크"], "생크림 케이크")).toBe(true);
    expect(productNamesMatch(["레드 벨벳 케이크"], "레드벨벳 케이크")).toBe(true);
    expect(productNamesMatch(["떡케이크 1호"], "떡케이크")).toBe(true);
  });

  it("카테고리만 같은 상품 이름은 맞지 않는다", () => {
    expect(productNamesMatch(["곰인형 케이크", "과자 케이크"], "꽃 케이크")).toBe(false);
    expect(productNamesMatch(["곰인형 케이크"], "케이크")).toBe(false);
  });

  it("한 글자 말은 이름 속 말의 첫 글자일 때만", () => {
    expect(productNamesMatch(["꽃바구니 케이크"], "꽃 케이크")).toBe(true);
    expect(productNamesMatch(["소용돌이 롤케이크"], "돌 케이크")).toBe(false);
    expect(productNamesMatch(["돌 축하 케이크"], "돌 케이크")).toBe(true);
  });
});
