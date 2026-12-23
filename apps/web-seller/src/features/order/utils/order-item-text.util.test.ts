import { describe, expect, it } from "vitest";
import type { OrderItemResponseDto } from "@/apps/web-seller/features/order/types/order.dto";
import { itemPriceLine, optionLine } from "./order-item-text.util";

describe("주문 항목 글", () => {
  // 1호 40,000 + 초 1,000 = 1개 41,000원
  const item = (quantity: number) =>
    ({
      quantity,
      sizeDisplayName: "1호",
      itemPrice: 41_000,
      optionsPrice: 1_000,
      selectedOptions: [
        { type: "SINGLE_SELECT", name: "맛", choices: [{ label: "초코", price: 0 }] },
        { type: "SINGLE_SELECT", name: "초", choices: [{ label: "큰 초", price: 1_000 }] },
      ],
    }) as unknown as OrderItemResponseDto;

  it("1개면 추가금을 그대로 적는다", () => {
    expect(itemPriceLine(item(1))).toBe("1호 · 1개 · 40,000원");
    expect(optionLine(item(1))).toBe("맛 초코 · 초 큰 초(+1,000원)");
  });

  it("2개부터는 추가금에도 개수를 적어 두 줄을 더하면 그 항목 금액이 된다(3개 = 120,000 + 3,000)", () => {
    expect(itemPriceLine(item(3))).toBe("1호 · 3개 · 120,000원");
    expect(optionLine(item(3))).toBe("맛 초코 · 초 큰 초(+1,000원 × 3)");
  });
});
