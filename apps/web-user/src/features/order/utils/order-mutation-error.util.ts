import { isAxiosError } from "axios";
import type { QueryClient } from "@tanstack/react-query";
import { orderQueryKeys } from "@/apps/web-user/features/order/constants/orderQueryKeys.constant";

/**
 * 주문 동작이 "지금 상태에서는 안 된다"(400·409)로 막혔는가 — 화면의 주문이 낡았다는 뜻이다
 * (그사이 입금 마감으로 취소됐거나 가게가 상태를 바꿈). 연결 실패·권한·횟수 제한(401·403·404·429·5xx)은
 * 다시 읽어도 또 실패해 조회 오류 알림만 한 번 더 뜨므로 넣지 않는다.
 */
export function isStaleOrderError(error: unknown): boolean {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === 400 || status === 409;
}

/**
 * 주문 동작이 막혔으면 주문(상세·목록)을 다시 읽어 지금 상태를 보여 준다. 실패 알림을 닫아도 화면이 입금대기로 남아
 * 계좌·"입금 완료했어요"가 계속 보이던 것(12-22 검토).
 */
export function refetchOrdersIfStale(queryClient: QueryClient, error: unknown): void {
  if (isStaleOrderError(error))
    void queryClient.invalidateQueries({ queryKey: orderQueryKeys.all });
}
