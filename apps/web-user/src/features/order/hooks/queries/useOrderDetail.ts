import { useQuery } from "@tanstack/react-query";
import { useQueryErrorAlert } from "@/apps/web-user/common/hooks/useQueryErrorAlert";
import { useRequireLogin } from "@/apps/web-user/common/hooks/useRequireLogin";
import { useAuthHasHydrated, useAuthStore } from "@/apps/web-user/common/store/auth.store";
import { orderApi } from "@/apps/web-user/features/order/apis/order.api";
import { orderQueryKeys } from "@/apps/web-user/features/order/constants/orderQueryKeys.constant";
import { OrderResponse } from "@/apps/web-user/features/order/types/order.type";

export function useOrderDetail(orderId: string) {
  const hasHydrated = useAuthHasHydrated();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const query = useQuery<OrderResponse>({
    queryKey: orderQueryKeys.detail(orderId),
    queryFn: () => orderApi.getOrderById(orderId),
    // 비로그인 상태로 요청하면 401 이 되므로 토큰 복원 후 로그인 상태에서만 조회
    enabled: hasHydrated && isAuthenticated && !!orderId,
    // 은행 앱에 다녀오는 사이 가게가 취소했거나 입금 마감이 지났을 수 있다 — 화면으로 돌아오면 늘 다시 읽는다(12-23 검토)
    refetchOnWindowFocus: "always",
  });

  // 뒤에서 다시 읽다 실패한 것(돌아온 직후 인터넷이 아직 안 붙음 등)은 보던 내용이 있으므로 창을 띄우지 않는다
  useQueryErrorAlert({ isError: query.isError && !query.data, error: query.error });
  useRequireLogin(hasHydrated && !isAuthenticated);

  // 토큰 복원 전에는 로그인 여부를 알 수 없어 로딩으로 취급 (안내 문구 깜빡임 방지)
  return { ...query, isLoading: !hasHydrated || query.isLoading };
}
