import type { StatisticsPeriodParams } from "@/apps/web-seller/features/statistics/types/statistics.dto";

export type StatisticsQueryName = "overview" | "orderInsights" | "visitors" | "visitorSummary";

export const statisticsQueryKeys = {
  all: ["statistics"] as const,
  period: (name: StatisticsQueryName, params: StatisticsPeriodParams) =>
    ["statistics", name, params.storeId, params.startDate, params.endDate] as const,
  trends: ["statistics", "trends"] as const,
} as const;
