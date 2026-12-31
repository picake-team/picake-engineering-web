import { describe, expect, it } from "vitest";
import {
  SEASONS,
  isSeasonOn,
  seasonsOn,
  type SeasonKey,
} from "@/apps/web-user/common/constants/season.constant";
import { getDesign, searchDesigns } from "@/apps/web-user/features/design/utils/design.util";
import { productCategoryFromKeyword } from "@/apps/web-user/features/product/constants/product-category.constant";

/** 한국 그 날 새벽(UTC로는 전날) — 날짜를 한국 기준으로 보는지까지 같이 본다 */
const kst = (iso: string) => new Date(`${iso}T03:00:00+09:00`);
const entries = Object.entries(SEASONS) as [SeasonKey, (typeof SEASONS)[SeasonKey]][];

describe("철마다 바뀌는 것(표 하나)", () => {
  it("한국 날짜로 처음·끝 날을 포함하고, 해를 넘겨도 된다", () => {
    expect(isSeasonOn("CHRISTMAS", kst("2026-12-25"))).toBe(true);
    expect(isSeasonOn("CHRISTMAS", kst("2026-12-26"))).toBe(false);
    expect(isSeasonOn("GRADUATION", kst("2026-12-26"))).toBe(true);
    expect(isSeasonOn("GRADUATION", kst("2027-02-28"))).toBe(true);
    expect(isSeasonOn("GRADUATION", kst("2027-03-01"))).toBe(false);
  });

  it("그 철에 보일 디자인이 있고, 홈 칸을 누르면 디자인이 6개 넘게 나오며 칸 사진의 디자인도 들어 있다", () => {
    for (const [key, { from, occasion, magazine }] of entries) {
      if (magazine) expect(getDesign(magazine.designId), key).not.toBeNull();
      if (!occasion) continue;
      const { category, q = "", designId } = occasion;
      const day = kst(
        `2027-${String(from[0]).padStart(2, "0")}-${String(from[1]).padStart(2, "0")}`,
      );
      const { items, matched } = searchDesigns({ categories: [category], q }, day);
      expect(matched, key).toBe(true);
      expect(items.length, key).toBeGreaterThanOrEqual(6);
      expect(
        items.map((d) => d.id),
        key,
      ).toContain(designId);
    }
  });

  it("추천 검색어는 누르면 결과가 나오게 카테고리로 이어진다", () => {
    for (const [key, { searchWords = [] }] of entries)
      for (const word of searchWords)
        expect(productCategoryFromKeyword(word), `${key} ${word}`).toBeTruthy();
  });

  it("한 해 어느 날에도 홈 카드·칸은 두 개까지(늘 보이는 것이 밀리지 않게)", () => {
    for (let i = 0; i < 365; i++) {
      const day = new Date(Date.UTC(2027, 0, 1 + i, 3));
      const on = seasonsOn(day).map((key) => SEASONS[key]);
      expect(on.filter((s) => s.magazine).length, day.toISOString()).toBeLessThanOrEqual(2);
      expect(on.filter((s) => s.occasion).length, day.toISOString()).toBeLessThanOrEqual(2);
      expect(on.filter((s) => s.categoryIcon).length, day.toISOString()).toBeLessThanOrEqual(1);
    }
  });
});
