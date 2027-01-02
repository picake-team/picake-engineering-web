import { OrderResponse, OrderStatus } from "@/apps/web-user/features/order/types/order.type";

/**
 * 총 금액 아래 한 줄: 가게가 예약을 확인하며 더한 금액과 까닭(2027-01-02).
 * 손님은 입금하면 그 금액에 동의한 것이라, 계좌가 보이는 곳에는 모두 둔다(예약 상세는 결제 정보에 줄로 나눠 보인다).
 */
export function ExtraPriceNote({
  order,
}: {
  order: Pick<OrderResponse, "extraPrice" | "extraPriceReason">;
}) {
  if (!order.extraPrice) return null;
  return (
    <span className="mt-0.5 block break-words text-xs font-normal text-gray-500">
      추가 금액 {order.extraPrice.toLocaleString()}원 포함
      {order.extraPriceReason ? ` · ${order.extraPriceReason}` : ""}
    </span>
  );
}

/**
 * 예약 목록 카드는 총 금액 없이 상품 값만 보인다 — 더한 금액이 있으면 그 아래 한 줄로 두어 낸 금액과 맞게 한다.
 * 입금 대기 카드는 바로 아래 총 금액에 같은 말(ExtraPriceNote)이 있어 빼고 보인다.
 */
export function ExtraPriceLine({
  order,
  className = "",
}: {
  order: Pick<OrderResponse, "extraPrice" | "extraPriceReason" | "orderStatus">;
  className?: string;
}) {
  if (!order.extraPrice || order.orderStatus === OrderStatus.PAYMENT_PENDING) return null;
  return (
    <p className={`break-words pl-[54px] text-xs text-gray-500 ${className}`}>
      추가 금액 {order.extraPrice.toLocaleString()}원
      {order.extraPriceReason ? ` · ${order.extraPriceReason}` : ""}
    </p>
  );
}
