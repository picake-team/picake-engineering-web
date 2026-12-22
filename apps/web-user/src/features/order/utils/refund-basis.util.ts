import { OrderStatus, type OrderResponse } from "@/apps/web-user/features/order/types/order.type";

/**
 * 환불 금액을 무엇으로 정하는지(2026-11-16).
 * - 가게가 취소한 예약(사장님 취소·취소환불대기)과 입금 마감으로 자동 취소됐는데 입금이 확인된 예약은
 *   결제한 금액을 돌려받는다(알림톡 M-08·M-11 "이체해 주신 금액을 환불"과 같게).
 * - 손님이 취소·환불을 요청한 예약만 가게 환불·취소 규정대로 정한다(11-15 운영자: 전액으로 약속하지 않기).
 */
export type RefundBasis = "store-cancel" | "payment-expired" | "store-rules";

type RefundBasisOrder = Pick<
  OrderResponse,
  "sellerCancelReason" | "sellerCancelRefundPendingReason" | "paymentPendingExpiredAt"
>;

export function getRefundBasis(order: RefundBasisOrder): RefundBasis {
  if (order.sellerCancelRefundPendingReason || order.sellerCancelReason) return "store-cancel";
  if (order.paymentPendingExpiredAt) return "payment-expired";
  return "store-rules";
}

/**
 * 입금 마감으로 취소된 뒤 손님이 "입금했어요"라며 환불 계좌를 남긴 예약(P-20). 아직 입금을 확인하지 않아 환불이 시작되지 않았다 —
 * 확인되면 운영자가 환불 대기로 되돌린다
 */
export function isDepositClaimOnly(
  order: Pick<OrderResponse, "orderStatus" | "refundBankName">,
): boolean {
  return order.orderStatus === OrderStatus.CANCEL_COMPLETED && !!order.refundBankName;
}

/** 취소·환불 계좌 화면 맨 위 안내 한 줄 */
export function refundNoticeMessage(
  order: RefundBasisOrder & Pick<OrderResponse, "totalPrice" | "orderStatus">,
): string {
  const paid = `결제 금액 ${order.totalPrice.toLocaleString()}원`;
  // 계좌를 적는 사이 마감이 지나 취소된 예약: 아직 입금을 확인한 것이 아니다(12-23 검토)
  if (order.orderStatus === OrderStatus.CANCEL_COMPLETED && order.paymentPendingExpiredAt) {
    return "입금 시간이 지나 취소된 예약이에요 · 계좌를 남기면 입금을 확인한 뒤 돌려받아요";
  }
  switch (getRefundBasis(order)) {
    case "store-cancel":
      return `${paid} · 가게 사정으로 취소되어 결제한 금액을 돌려받아요`;
    case "payment-expired":
      return `${paid} · 입금이 확인되어 결제한 금액을 돌려받아요`;
    default:
      return `${paid} · 환불 금액은 가게 환불 규정대로 정해요`;
  }
}
