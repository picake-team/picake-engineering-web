import { isAxiosError } from "axios";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { orderApi } from "@/apps/web-user/features/order/apis/order.api";
import { CreateOrderRequest, OrderResponse } from "@/apps/web-user/features/order/types/order.type";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { recordStoreVisit } from "@/apps/web-user/features/store/utils/store-visit.util";

/** storeId는 기록용(어느 가게 예약인지) — 주문 요청에는 가게 번호가 없다 */
export function useCreateOrder(storeId?: string) {
  const { showAlert } = useAlertStore();
  const router = useRouter();

  return useMutation<Pick<OrderResponse, "id">, Error, CreateOrderRequest>({
    mutationFn: (data: CreateOrderRequest) => orderApi.createOrder(data),
    onSuccess: (response, { productId }) => {
      trackEvent("success_reservation", {
        reservation_id: response.id,
        product_id: productId,
        store_id: storeId,
      });
      if (storeId) recordStoreVisit(storeId, { kind: "REQUEST_SENT" });
      // 주문 ID를 쿼리 파라미터로 전달하여 완료 페이지로 이동
      router.push(`/reservation/complete?orderId=${response.id}`);
    },
    onError: (error, { productId }) => {
      trackEvent("fail_reservation", {
        product_id: productId,
        store_id: storeId,
        fail_reason:
          isAxiosError(error) && error.response?.status === 409 ? "option_changed" : "api_error",
      });
      showAlert({
        type: "error",
        title: "예약하지 못했어요",
        message: getApiMessage.error(error),
      });
    },
  });
}
