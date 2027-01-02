import { daysBetweenKeys, kstDateKey } from "@/apps/web-seller/common/utils/kst-date.util";
import type { OrderResponseDto } from "@/apps/web-seller/features/order/types/order.dto";

/**
 * 환불 금액을 무엇으로 정하는지. 손님 화면(web-user refund-basis.util)과 같은 기준이라 고치면 같이 고친다.
 * - 가게가 취소한 예약과, 입금 마감으로 취소됐는데 입금이 확인된 예약은 손님에게 결제한 금액을 돌려준다고 안내한다
 * - 손님이 취소·환불을 요청한 예약만 예약할 때 동의한 가게 규정대로 정한다
 */
export type RefundBasis = "store-cancel" | "payment-expired" | "store-rules";

export function getRefundBasis(
  order: Pick<
    OrderResponseDto,
    "sellerCancelReason" | "sellerCancelRefundPendingReason" | "paymentPendingExpiredAt"
  >,
): RefundBasis {
  if (order.sellerCancelRefundPendingReason || order.sellerCancelReason) return "store-cancel";
  if (order.paymentPendingExpiredAt) return "payment-expired";
  return "store-rules";
}

/** 픽업 며칠 전에 취소했는지(한국 날짜). 취소한 때가 남지 않은 예약(2026-11-16 전)은 null */
export function cancelTimingText(
  order: Pick<OrderResponseDto, "canceledAt" | "pickupDate">,
): string | null {
  if (!order.canceledAt) return null;
  const days = daysBetweenKeys(kstDateKey(order.canceledAt), kstDateKey(order.pickupDate));
  if (days < 0) return "픽업 날이 지난 뒤 취소했어요";
  return days === 0 ? "픽업 당일에 취소했어요" : `픽업 ${days}일 전에 취소했어요`;
}
