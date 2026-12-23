import { useQuery } from "@tanstack/react-query";
import { useAuthStore, useAuthHasHydrated } from "@/apps/web-user/common/store/auth.store";
import { alarmApi } from "@/apps/web-user/features/alarm/apis/alarm.api";
import { alarmQueryKeys } from "@/apps/web-user/features/alarm/constants/alarmQueryKeys.constant";

/**
 * 안 읽은 알림 수. 이 부품이 서버 그림에 이어 붙은 뒤에만 내준다 — 바깥 틀(머리줄)이 먼저 받아 둔 수를 첫 그림에 쓰면 서버가 그린
 * "알람"과 달라져, 로그인한 손님의 홈 전체를 브라우저가 다시 그렸다(12-23 검토)
 */
export function useAlarmUnreadCount(): { data: number | undefined } {
  const hasHydrated = useAuthHasHydrated();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const accessToken = useAuthStore((s) => s.accessToken);

  const query = useQuery({
    queryKey: [...alarmQueryKeys.all, "unread"] as const,
    queryFn: () => alarmApi.getUnreadCount(),
    enabled: hasHydrated && isAuthenticated && Boolean(accessToken),
  });
  // 위쪽 지역 이름·알림 숫자 같은 바탕 조회는 실패해도 오류 창을 띄우지 않는다(목록 화면의 "다시 시도"와 겹치지 않게)

  return { data: hasHydrated ? query.data : undefined };
}
