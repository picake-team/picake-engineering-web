import { OrderResponse } from "@/apps/web-user/features/order/types/order.type";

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
