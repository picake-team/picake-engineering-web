import { describe, expect, it } from "vitest";
import {
  EXTRA_PRICE_LIMITS,
  extraPriceState,
  parseExtraPrice,
} from "@/apps/web-seller/features/order/utils/extra-price.util";

describe("예약 확인: 더하는 금액", () => {
  it("숫자만 받는다", () => {
    expect(parseExtraPrice("8,000")).toBe(8_000);
    expect(parseExtraPrice("8000원")).toBe(8_000);
    expect(parseExtraPrice("-5,000")).toBe(5_000);
    expect(parseExtraPrice("0")).toBe(0);
    expect(parseExtraPrice("")).toBe(0);
  });

  it("한도를 넘긴 금액은 줄이지 않고 그대로 받아 알려 준다", () => {
    expect(parseExtraPrice("1,000,001")).toBe(1_000_001);
    // 0을 하나 더 친 것(1,000만 원)이 100만 원으로 줄어 그대로 더해지지 않게
    for (const typed of ["10,000,000", "80,000,000", "1,000,000,000"]) {
      expect(parseExtraPrice(typed)).toBeGreaterThan(EXTRA_PRICE_LIMITS.PRICE_MAX);
    }
  });

  it("금액과 내용은 함께 있어야 더한다", () => {
    expect(extraPriceState({ price: 0, reason: "" })).toBe("none");
    expect(extraPriceState({ price: 0, reason: "   " })).toBe("none");
    expect(extraPriceState({ price: 8_000, reason: "꽃 추가" })).toBe("ready");
    expect(extraPriceState({ price: 8_000, reason: " " })).toBe("no-reason");
    expect(extraPriceState({ price: 0, reason: "꽃 추가" })).toBe("no-price");
  });

  it("100만 원까지 더한다", () => {
    expect(extraPriceState({ price: 1_000_000, reason: "꽃 추가" })).toBe("ready");
    expect(extraPriceState({ price: 1_000_001, reason: "꽃 추가" })).toBe("too-big");
    expect(extraPriceState({ price: 1_000_001, reason: "" })).toBe("too-big");
  });
});
