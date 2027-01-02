/**
 * 통계 조회(매출·주문, 손님). 기간·스토어마다 쿼리 키 분리, 같은 스토어에서 기간만 바꿀 때는 이전 데이터 유지.
 */
import { useQuery } from "@tanstack/react-query";
import { statisticsApi } from "@/apps/web-seller/features/statistics/apis/statistics.api";
import {
  statisticsQueryKeys,
  type StatisticsQueryName,
} from "@/apps/web-seller/features/statistics/constants/statisticsQueryKeys.constant";
import type { StatisticsPeriodParams } from "@/apps/web-seller/features/statistics/types/statistics.dto";

function usePeriodQuery<T>(
  name: StatisticsQueryName,
  fetchPeriod: (params: StatisticsPeriodParams) => Promise<T>,
  { storeId, startDate, endDate }: StatisticsPeriodParams,
) {
  return useQuery<T>({
    queryKey: statisticsQueryKeys.period(name, { storeId, startDate, endDate }),
    queryFn: () => fetchPeriod({ storeId, startDate, endDate }),
    enabled: !!storeId && !!startDate && !!endDate && startDate <= endDate,
    // 다른 스토어로 옮기면 앞 스토어 숫자를 잠깐이라도 보이지 않는다(12-23). 키는 ["statistics",이름,storeId,…]
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === storeId ? previous : undefined,
  });
}

export const useStatisticsOverviewQuery = (params: StatisticsPeriodParams) =>
  usePeriodQuery("overview", statisticsApi.getOverview, params);

export const useOrderInsightsQuery = (params: StatisticsPeriodParams) =>
  usePeriodQuery("orderInsights", statisticsApi.getOrderInsights, params);

export const useVisitorOverviewQuery = (params: StatisticsPeriodParams) =>
  usePeriodQuery("visitors", statisticsApi.getVisitorOverview, params);

export const useVisitorSummaryQuery = (params: StatisticsPeriodParams) =>
  usePeriodQuery("visitorSummary", statisticsApi.getVisitorSummary, params);
