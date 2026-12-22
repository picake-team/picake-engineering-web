import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { orderQueryKeys } from "@/apps/web-user/features/order/constants/orderQueryKeys.constant";
import { OrderResponse } from "@/apps/web-user/features/order/types/order.type";

/** 마감이 지난 뒤 한 번 더 다시 읽기까지 — 기기 시계가 서버보다 조금 빠르면 처음 읽을 때는 아직 입금대기라서 */
const EXPIRED_REFETCH_RETRY_MS = 15 * 1000;

const FALLBACK_PAYMENT_DEADLINE_MS = 12 * 60 * 60 * 1000;

export function resolveDeadlineMs(order: OrderResponse): number | null {
  if (order.paymentPendingDeadlineAt) {
    return new Date(order.paymentPendingDeadlineAt).getTime();
  }
  if (order.paymentPendingAt) {
    return new Date(order.paymentPendingAt).getTime() + FALLBACK_PAYMENT_DEADLINE_MS;
  }
  return null;
}

/**
 * 입금대기 카운트다운
 * - 서버가 내려준 paymentPendingDeadlineAt 우선 사용
 * - 없으면 paymentPendingAt + 12시간으로 fallback
 * - 0이 되면 주문을 다시 읽는다. 서버는 읽을 때 마감 지난 주문을 취소로 바꾸므로, 화면에 계좌·"간편 입금하기"·"입금 완료했어요"가
 *   낡은 채 남아 취소된 예약에 송금하는 일을 막는다(12-22 검토 — 전에는 시계만 00:00:00 회색으로 멈췄다)
 */
export function usePaymentCountdown(order: OrderResponse) {
  const queryClient = useQueryClient();
  const orderRef = useRef(order);
  orderRef.current = order;

  const getRemainingMs = () => {
    const deadline = resolveDeadlineMs(orderRef.current);
    if (deadline == null) return 0;
    return Math.max(0, deadline - Date.now());
  };

  const [remainingMs, setRemainingMs] = useState(getRemainingMs);

  useEffect(() => {
    setRemainingMs(getRemainingMs());
    const timer = setInterval(() => {
      const next = getRemainingMs();
      setRemainingMs(next);
      if (next <= 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [order.id, order.paymentPendingDeadlineAt, order.paymentPendingAt]);

  const h = String(Math.floor(remainingMs / 3600000)).padStart(2, "0");
  const m = String(Math.floor((remainingMs % 3600000) / 60000)).padStart(2, "0");
  const s = String(Math.floor((remainingMs % 60000) / 1000)).padStart(2, "0");

  const hasDeadline = resolveDeadlineMs(order) != null;
  const isExpired = remainingMs <= 0;

  useEffect(() => {
    if (!hasDeadline || !isExpired) return;
    // 같은 화면에 이 훅이 여럿 있어도(목록 카드·상세 머리·시트) 진행 중인 읽기를 다시 쓰고 새로 보내지 않는다
    const refetch = () =>
      void queryClient.invalidateQueries(
        { queryKey: orderQueryKeys.all },
        { cancelRefetch: false },
      );
    refetch();
    const again = setTimeout(refetch, EXPIRED_REFETCH_RETRY_MS);
    return () => clearTimeout(again);
  }, [hasDeadline, isExpired, order.id, queryClient]);

  return {
    text: `${h}:${m}:${s}`,
    isExpired,
  };
}
