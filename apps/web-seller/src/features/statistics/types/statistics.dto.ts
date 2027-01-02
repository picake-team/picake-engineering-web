import type { ManualOrderSource } from "@/apps/web-seller/features/manual-order/types/manual-order.dto";

/**
 * GET `/v1/seller/statistics/orders/overview` 응답 본문(`data` 필드).
 * 접수일(created_at)이 기간에 들어가고 상태가 `includedOrderStatuses`인 주문만 집계.
 */

export interface OrderStatisticsProductStatDto {
  productId: string;
  productName: string;
  revenue: number;
  orderCount: number;
}

export interface OrderStatisticsWeekdayDto {
  weekday: number;
  label: string;
  total: number;
}

export interface OrderStatisticsHourlyDto {
  hour: number;
  count: number;
}

/** 직접 적은 주문(기획 I-42) 받은 곳 한 줄 */
export interface ManualOrderSourceStatDto {
  source: ManualOrderSource;
  sales: number;
  orders: number;
}

/**
 * 직접 적은 주문(기획 I-42) 통계. Picake 주문과 달리 픽업 날이 기간 안이고 오늘까지 지난 주문을 센다.
 * 매출은 금액을 적은 주문만. 사장님 화면은 Picake 숫자와 더해 보인다
 */
export interface ManualOrderStatisticsDto {
  totalSales: number;
  totalOrders: number;
  bySource: ManualOrderSourceStatDto[];
  weekdayPickupSales: OrderStatisticsWeekdayDto[];
  weekdayPickupOrders: OrderStatisticsWeekdayDto[];
  hourlyPickupOrders: OrderStatisticsHourlyDto[];
}

export interface OrderStatisticsOverviewResponseDto {
  includedOrderStatuses: string[];
  totalSales: number;
  totalOrders: number;
  topProductsByRevenue: OrderStatisticsProductStatDto[];
  topProductsByOrders: OrderStatisticsProductStatDto[];
  weekdaySales: OrderStatisticsWeekdayDto[];
  weekdayOrders: OrderStatisticsWeekdayDto[];
  hourlyOrders: OrderStatisticsHourlyDto[];
  /** 픽업 예정일시(Asia/Seoul) 기준, 픽업일 없는 주문 제외 */
  weekdayPickupSales: OrderStatisticsWeekdayDto[];
  weekdayPickupOrders: OrderStatisticsWeekdayDto[];
  hourlyPickupOrders: OrderStatisticsHourlyDto[];
  /** 직접 적은 주문(기획 I-42). 옛 서버면 없다 */
  manual?: ManualOrderStatisticsDto;
}

/** 통계 조회 공통 쿼리(YYYY-MM-DD, 한국 날짜, 두 날 포함) */
export interface StatisticsPeriodParams {
  storeId: string;
  startDate: string;
  endDate: string;
}

/** 많이 고른 크기·맛 한 줄 */
export interface OrderPickStatDto {
  label: string;
  orders: number;
}

/** GET `/v1/seller/statistics/orders/insights` (기획 I-119). 모두 주문받은 날 기준 */
export interface OrderInsightsResponseDto {
  sizes: OrderPickStatDto[];
  options: OrderPickStatDto[];
  /** 픽업 며칠 전에 예약했는지 주문 수 8칸: 당일, 1~6일, 7일 이상 */
  leadDays: number[];
  returning: { customers: number; returningCustomers: number };
  quotes: { received: number; sent: number; reserved: number };
  cancels: { customer: number; unpaid: number; seller: number; unconfirmed: number };
}

export type VisitorSource =
  | "LINK"
  | "HOME"
  | "SEARCH"
  | "MAP"
  | "OUTSIDE_SEARCH"
  | "SAVED"
  | "OTHER";

/** 어제 순위와 비교: 올랐음 · 내렸음 · 그대로 · 새로 듦 */
export type TrendChange = "up" | "down" | "same" | "new";

/** GET `/v1/seller/statistics/trends` (기획 I-119, 통계 "유행" 탭·홈). 네이버에서 받지 못했으면 빈 목록 */
export interface TrendsResponseDto {
  /** 곧 많이 찾을 케이크(먼저 오는 순). peakWeekStart는 가장 많이 찾을 주의 월요일 */
  upcoming: { label: string; peakWeekStart: string }[];
  /** 지금 뜨는 케이크(손님 화면의 요즘 뜨는 검색어와 같은 순위) */
  rising: {
    basedOn: string | null;
    items: { rank: number; label: string; change: TrendChange }[];
  };
}

/** GET `/v1/seller/statistics/visitors/summary` (기획 I-119, 홈 한 줄) */
export interface VisitorSummaryResponseDto {
  visitors: number;
  productViews: number;
  newLikes: number;
}

export interface VisitorProductStatDto {
  productId: string;
  productName: string;
  views: number;
  newLikes: number;
}

/** GET `/v1/seller/statistics/visitors/overview` (기획 I-119, 통계 "손님" 탭) */
export interface VisitorOverviewResponseDto {
  /** 방문·조회를 세기 시작한 날(YYYY-MM-DD) */
  countedFrom: string;
  totals: VisitorSummaryResponseDto & { reservations: number };
  /** 바로 앞 같은 길이 기간. 방문·조회는 그때 아직 세지 않았으면 null */
  previous: {
    visitors: number | null;
    productViews: number | null;
    newLikes: number;
    reservations: number;
  };
  /** 기간이 31일을 넘으면 한 주씩(date는 그 주 첫날) */
  chart: { unit: "DAY" | "WEEK"; points: { date: string; visitors: number }[] };
  weekdayVisitors: OrderStatisticsWeekdayDto[];
  hourlyVisitors: OrderStatisticsHourlyDto[];
  funnel: { visitors: number; productViewers: number; starters: number; senders: number };
  topProductsByViews: VisitorProductStatDto[];
  topProductsByLikes: VisitorProductStatDto[];
  /** 많은 순(그 밖은 맨 끝), 0명인 곳도 */
  sources: { source: VisitorSource; visitors: number }[];
  /** 문의한 손님(사람 수). chatReplyMinutes는 답하기까지 걸린 시간의 가운데 값, 답한 적이 없으면 null */
  inquiries: {
    chat: number;
    kakao: number;
    phone: number;
    instagram: number;
    chatReplyMinutes: number | null;
  };
}
