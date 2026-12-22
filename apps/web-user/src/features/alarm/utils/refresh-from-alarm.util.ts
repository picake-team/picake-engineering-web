import type { QueryClient } from "@tanstack/react-query";
import { alarmQueryKeys } from "@/apps/web-user/features/alarm/constants/alarmQueryKeys.constant";
import type { AlarmNotificationItem } from "@/apps/web-user/features/alarm/types/alarm.type";
import { orderQueryKeys } from "@/apps/web-user/features/order/constants/orderQueryKeys.constant";
import { quoteQueryKeys } from "@/apps/web-user/features/quote/constants/quote.constant";

type Invalidator = Pick<QueryClient, "invalidateQueries">;

/**
 * 알림이 오면 그 알림이 가리키는 화면도 다시 읽는다(보고 있는 화면만 실제로 요청이 나간다).
 * 예전에는 알림 목록만 새로 읽어, 입금 계좌를 보고 있는 사이 가게가 예약을 취소해도 화면은 "입금 대기" 그대로라
 * 취소된 예약에 송금할 수 있었고, 견적을 기다리는 화면에는 새 견적이 보이지 않았다(12-23 검토).
 */
export function refreshFromAlarm(queryClient: Invalidator, item: AlarmNotificationItem): void {
  void queryClient.invalidateQueries({ queryKey: alarmQueryKeys.list() });
  void queryClient.invalidateQueries({ queryKey: alarmQueryKeys.unread() });
  if (item.orderId) void queryClient.invalidateQueries({ queryKey: orderQueryKeys.all });
  if (item.quoteRequestId) void queryClient.invalidateQueries({ queryKey: quoteQueryKeys.all });
}

/** 소켓이 끊겼다 다시 붙었을 때: 끊긴 사이 온 알림은 다시 오지 않으므로 보고 있는 화면을 한 번 새로 읽는다 */
export function refreshAfterReconnect(queryClient: Invalidator): void {
  for (const queryKey of [
    alarmQueryKeys.list(),
    alarmQueryKeys.unread(),
    orderQueryKeys.all,
    quoteQueryKeys.all,
  ]) {
    void queryClient.invalidateQueries({ queryKey });
  }
}
