/**
 * 주문 항목을 사람이 읽는 글로(주문 상세·PC 주문서 인쇄·엑셀이 같이 쓴다, 기획 I-54).
 * 같은 주문이 화면·종이·엑셀에서 같은 말로 보이게 한 곳에 둔다.
 */
import type {
  OrderItemResponseDto,
  OrderResponseDto,
} from "@/apps/web-seller/features/order/types/order.dto";
import { formatWon } from "@/apps/web-seller/common/utils/won.util";

/** 고르는 옵션 한 줄: "맛 초코 · 초 큰 초(+1,000원)". 2개부터는 "(+1,000원 × 3)" — 앞 줄 금액이 개수를 곱한 값이라 같이 맞춘다 */
export function optionLine(item: OrderItemResponseDto): string | null {
  const parts: string[] = [];
  const times = item.quantity > 1 ? ` × ${item.quantity}` : "";
  for (const o of item.selectedOptions ?? []) {
    if (o.type === "SINGLE_SELECT" || o.type === "MULTI_SELECT") {
      const labels = (o.choices ?? []).map((c) =>
        c.price > 0 ? `${c.label}(+${c.price.toLocaleString("ko-KR")}원${times})` : c.label,
      );
      if (labels.length) parts.push(`${o.name} ${labels.join(", ")}`);
    }
  }
  return parts.length ? parts.join(" · ") : null;
}

/** 사이즈 · 수량 · 옵션 뺀 금액 */
export function itemPriceLine(item: OrderItemResponseDto): string {
  const unitBeforeOptions = Math.max(0, item.itemPrice - (item.optionsPrice ?? 0));
  const parts = [
    item.sizeDisplayName?.trim(),
    `${item.quantity}개`,
    formatWon(unitBeforeOptions * item.quantity),
  ].filter(Boolean);
  return parts.join(" · ");
}

/** 손님이 올린 참고 사진(사진 옵션 + 항목 사진, 같은 주소는 한 번) */
export function referenceImages(item: OrderItemResponseDto): string[] {
  const urls = [
    ...(item.selectedOptions ?? []).reduce<string[]>(
      (acc, o) => (o.type === "IMAGE" ? acc.concat(o.imageUrls ?? []) : acc),
      [],
    ),
    ...(item.imageUrls ?? []),
  ];
  return Array.from(new Set(urls));
}

/** 손님이 적은 글 옵션(레터링 등). 옛 주문은 letteringMessage 하나 */
export function itemTexts(item: OrderItemResponseDto): { label: string; text: string }[] {
  const texts = (item.selectedOptions ?? [])
    .filter((o) => o.type === "TEXT" && o.text?.trim())
    .map((o) => ({ label: o.name, text: (o.text ?? "").trim() }));
  const legacy = item.letteringMessage?.trim();
  if (texts.length === 0 && legacy) return [{ label: "레터링", text: legacy }];
  return texts;
}

/** 예약을 확인하며 더한 금액: "추가 금액 8,000원 · 장미 다섯 송이 추가" */
export function extraPriceLine(
  order: Pick<OrderResponseDto, "extraPrice" | "extraPriceReason">,
): string | null {
  if (!order.extraPrice) return null;
  return [`추가 금액 ${formatWon(order.extraPrice)}`, order.extraPriceReason?.trim()]
    .filter(Boolean)
    .join(" · ");
}

/** 엑셀 한 칸: 항목마다 "사이즈 · 수량 · 옵션 · 레터링", 더한 금액이 있으면 끝에 */
export function orderItemsDetailText(order: OrderResponseDto): string {
  const items = order.orderItems.map((item) => {
    const parts = [
      item.sizeDisplayName?.trim(),
      `${item.quantity}개`,
      optionLine(item),
      ...itemTexts(item).map((t) => `${t.label} "${t.text}"`),
    ].filter(Boolean);
    return parts.join(" · ");
  });
  return [...items, extraPriceLine(order)].filter(Boolean).join(" / ");
}
