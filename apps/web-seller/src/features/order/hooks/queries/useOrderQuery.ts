import { useQuery } from "@tanstack/react-query";
import { orderApi } from "@/apps/web-seller/features/order/apis/order.api";
import { orderQueryKeys } from "@/apps/web-seller/features/order/constants/orderQueryKeys.constant";
import {
  OrderListResponseDto,
  OrderSortBy,
  OrderResponseDto,
} from "@/apps/web-seller/features/order/types/order.dto";

export function useOrderDetail(orderId: string) {
  const query = useQuery<OrderResponseDto>({
    queryKey: orderQueryKeys.detail(orderId),
    queryFn: () => orderApi.getOrderDetail(orderId),
    enabled: !!orderId,
  });

  return query;
}

/** 캘린더가 한 번에 받는 주문 수. 그 기간 주문이 더 있으면 다음 쪽을 이어 받는다 */
export const CALENDAR_ORDERS_PAGE_SIZE = 200;
/** 이어 받는 최대 쪽 수(5,000건) — 끝없이 돌지 않게 */
const CALENDAR_ORDERS_MAX_PAGES = 25;

/**
 * 픽업 기간의 Picake 주문을 끝까지 받는다(취소 포함 — 화면이 거른다).
 * 전에는 첫 200건(최근 들어온 순)만 받아, 대목에 한 달 주문이 200건을 넘으면 일찍 받은 예약이
 * 캘린더·홈 이번 주·주문서 인쇄에서 말없이 빠졌다(12-23 검토)
 */
export async function fetchPickupRangeOrders(
  storeId: string,
  pickupStartKey: string,
  pickupEndKey: string,
): Promise<OrderListResponseDto> {
  // 최근 순으로 이어 받는 사이 새 예약이 오면 앞 쪽 끝 주문이 다음 쪽에 또 온다 — 번호로 하나만 남긴다
  const all = new Map<string, OrderResponseDto>();
  let last: OrderListResponseDto | undefined;
  for (let page = 1; page <= CALENDAR_ORDERS_MAX_PAGES; page += 1) {
    last = await orderApi.getOrders({
      page,
      limit: CALENDAR_ORDERS_PAGE_SIZE,
      sortBy: OrderSortBy.LATEST,
      storeId,
      pickupStartDate: pickupStartKey,
      pickupEndDate: pickupEndKey,
    });
    last.data.forEach((order) => all.set(order.id, order));
    if (!last.meta?.hasNext) break;
  }
  return { ...last!, data: [...all.values()] };
}

/** 스토어 캘린더: 픽업 월(YYYY-MM-DD ~ YYYY-MM-DD) 주문 목록 */
export function useCalendarMonthOrders(
  storeId: string,
  pickupStartKey: string,
  pickupEndKey: string,
  opts?: { enabled?: boolean },
) {
  const query = useQuery<OrderListResponseDto>({
    queryKey: orderQueryKeys.calendarMonthByStore(storeId, pickupStartKey, pickupEndKey),
    queryFn: () => fetchPickupRangeOrders(storeId, pickupStartKey, pickupEndKey),
    enabled: (opts?.enabled ?? true) && !!storeId && !!pickupStartKey && !!pickupEndKey,
  });

  return query;
}
