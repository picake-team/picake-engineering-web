import { sellerClient } from "@/apps/web-seller/common/config/axios.config";
import type {
  OrderInsightsResponseDto,
  OrderStatisticsOverviewResponseDto,
  StatisticsPeriodParams,
  TrendsResponseDto,
  VisitorOverviewResponseDto,
  VisitorSummaryResponseDto,
} from "@/apps/web-seller/features/statistics/types/statistics.dto";

async function getStatistics<T>(path: string, params?: StatisticsPeriodParams): Promise<T> {
  const response = await sellerClient.get<{ data: T }>(`/statistics/${path}`, { params });
  return response.data.data;
}

/** GET `/v1/seller/statistics/*`. 쿼리는 storeId, startDate, endDate (YYYY-MM-DD, Asia/Seoul 달력). 유행은 쿼리가 없다 */
export const statisticsApi = {
  /** 매출·주문 수·잘 팔린 상품(픽업 완료 주문만) */
  getOverview: (params: StatisticsPeriodParams) =>
    getStatistics<OrderStatisticsOverviewResponseDto>("orders/overview", params),
  /** 많이 고른 크기·맛, 며칠 전 예약, 다시 온 손님, 견적, 취소(기획 I-119) */
  getOrderInsights: (params: StatisticsPeriodParams) =>
    getStatistics<OrderInsightsResponseDto>("orders/insights", params),
  /** 방문·조회·어디서 왔는지(기획 I-119) */
  getVisitorOverview: (params: StatisticsPeriodParams) =>
    getStatistics<VisitorOverviewResponseDto>("visitors/overview", params),
  /** 홈 한 줄에 쓰는 숫자 셋 */
  getVisitorSummary: (params: StatisticsPeriodParams) =>
    getStatistics<VisitorSummaryResponseDto>("visitors/summary", params),
  /** 곧 많이 찾을 케이크·지금 뜨는 케이크(기획 I-119) */
  getTrends: () => getStatistics<TrendsResponseDto>("trends"),
};
