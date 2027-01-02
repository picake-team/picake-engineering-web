/**
 * GET `/v1/seller/statistics/orders/overview`. 기간·스토어마다 쿼리 키 분리, 같은 스토어에서 기간만 바꿀 때는 이전 데이터 유지.
 */
import { useQuery } from "@tanstack/react-query";
import { statisticsApi } from "@/apps/web-seller/features/statistics/apis/statistics.api";
import { statisticsQueryKeys } from "@/apps/web-seller/features/statistics/constants/statisticsQueryKeys.constant";
import type { OrderStatisticsOverviewResponseDto } from "@/apps/web-seller/features/statistics/types/statistics.dto";

export function useStatisticsOverviewQuery(params: {
  storeId: string;
  startDate: string;
  endDate: string;
}) {
  const { storeId, startDate, endDate } = params;

  const query = useQuery<OrderStatisticsOverviewResponseDto>({
    queryKey: statisticsQueryKeys.overview({ storeId, startDate, endDate }),
    queryFn: () => statisticsApi.getOverview({ storeId, startDate, endDate }),
    enabled: !!storeId && !!startDate && !!endDate && startDate <= endDate,
    // 다른 스토어로 옮기면 앞 스토어 매출을 잠깐이라도 보이지 않는다(12-23). 키는 ["statistics","overview",storeId,…]
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === storeId ? previous : undefined,
  });

  return query;
}
