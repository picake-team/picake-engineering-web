import { describe, expect, it } from "vitest";
import { budgetOptions, budgetText } from "@/apps/web-user/features/quote/utils/quote-budget.util";

const labels = (price: number | null) => budgetOptions(price).map(budgetText);
const ends = (price: number | null) => {
  const all = labels(price);
  return [all[0], all[5]];
};

describe("예산 칸 — 그 케이크 값에서 시작하는 여섯 칸", () => {
  it("상품 없이 연 요청서는 3만원까지부터", () => {
    expect(labels(null)).toEqual([
      "3만원까지",
      "3만~5만원",
      "5만~7만원",
      "7만~10만원",
      "10만~15만원",
      "15만원 이상",
    ]);
  });

  it("값이 얼마든 첫 칸이 그 값보다 위에서 끝난다", () => {
    expect(ends(1_000)).toEqual(["3만원까지", "15만원 이상"]);
    expect(ends(25_000)).toEqual(["3만원까지", "15만원 이상"]);
    expect(ends(40_000)).toEqual(["5만원까지", "20만원 이상"]);
    expect(ends(60_000)).toEqual(["7만원까지", "25만원 이상"]);
    expect(ends(100_000)).toEqual(["15만원까지", "40만원 이상"]);
    expect(labels(180_000)).toEqual([
      "20만원까지",
      "20만~25만원",
      "25만~30만원",
      "30만~40만원",
      "40만~50만원",
      "50만원 이상",
    ]);
    expect(ends(250_000)).toEqual(["30만원까지", "80만원 이상"]);
    expect(ends(1_200_000)).toEqual(["150만원까지", "400만원 이상"]);
  });

  it("아주 비싼 상품도 여섯 칸이고, 서버가 받는 1,000만원을 넘지 않는다", () => {
    for (const price of [3_000_000, 9_000_000, 2_147_483_647]) {
      expect(labels(price)).toEqual([
        "300만원까지",
        "300만~400만원",
        "400만~500만원",
        "500만~700만원",
        "700만~1,000만원",
        "1,000만원 이상",
      ]);
    }
  });

  it("어느 값에서도 칸이 빈틈없이 이어진다", () => {
    for (let price = 0; price <= 12_000_000; price += 35_000) {
      const options = budgetOptions(price);
      expect(options).toHaveLength(6);
      expect(options[0].min).toBeNull();
      expect(options[5].max).toBeNull();
      options.slice(1).forEach((o, i) => expect(o.min).toBe(options[i].max));
    }
  });

  it("안 골랐으면 안 정했어요", () => {
    expect(budgetText(null)).toBe("안 정했어요");
  });
});
