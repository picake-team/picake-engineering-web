import { describe, expect, it } from "vitest";
import { itemBasePrice, itemLineTotal } from "./order-item-price.util";

describe("주문 줄 금액", () => {
  // 판매가 32,000 + 1호 8,000 + 초 1,000 = 1개 41,000원
  const item = {
    itemPrice: 41_000,
    sizePrice: 8_000,
    quantity: 3,
    selectedOptions: [{ price: 1_000 }, { price: 0 }],
  };

  it("상품 줄은 크기·옵션을 뺀 값이라, 상세 줄을 더하면 1개 값이 된다", () => {
    expect(itemBasePrice(item)).toBe(32_000);
    expect(itemBasePrice(item) + 8_000 + 1_000).toBe(item.itemPrice);
  });

  it("크기 값이 없는 옛 주문도 셈한다", () => {
    expect(itemBasePrice({ itemPrice: 30_000, quantity: 1, selectedOptions: [] })).toBe(30_000);
  });

  it("줄 금액은 개수만큼", () => {
    expect(itemLineTotal(item)).toBe(123_000);
  });
});
