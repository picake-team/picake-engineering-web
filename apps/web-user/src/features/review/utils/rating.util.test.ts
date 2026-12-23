import { describe, expect, it } from "vitest";
import { formatRating } from "@/apps/web-user/features/review/utils/rating.util";

describe("formatRating(후기 별점)", () => {
  it("반 개짜리 별점을 준 대로 보인다", () => {
    expect(formatRating(3.5)).toBe("3.5");
    expect(formatRating(4.5)).toBe("4.5");
    expect(formatRating(0.5)).toBe("0.5");
  });
  it("정수는 소수점 없이", () => {
    expect(formatRating(5)).toBe("5");
  });
});
