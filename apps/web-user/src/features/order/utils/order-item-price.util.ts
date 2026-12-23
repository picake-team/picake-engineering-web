import type { OrderItemResponse } from "@/apps/web-user/features/order/types/order.type";

type PricedItem = Pick<OrderItemResponse, "itemPrice" | "sizePrice" | "quantity"> & {
  selectedOptions: readonly { price: number }[];
};

/**
 * 크기·옵션을 빼고 상품만의 값(1개). `itemPrice`에는 크기·옵션 추가금이 이미 들어 있어, 상세 줄에 그대로 쓰면 추가금을 두 번
 * 보인다 — 41,000원짜리가 "상품명 41,000 · 1호 +8,000 · 초 +1,000"으로 나와 더하면 50,000원이었다(12-23 검토)
 */
export function itemBasePrice(item: PricedItem): number {
  const extras =
    (item.sizePrice ?? 0) + item.selectedOptions.reduce((sum, option) => sum + option.price, 0);
  return Math.max(0, item.itemPrice - extras);
}

/** 그 줄에서 내는 금액(1개 값 × 개수). 견적 예약 줄·예약 완료 화면과 같은 기준 */
export function itemLineTotal(item: Pick<PricedItem, "itemPrice" | "quantity">): number {
  return item.itemPrice * item.quantity;
}
