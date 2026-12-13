import type {
  SearchTrendItem,
  SearchTrends,
} from "@/apps/web-user/features/search-trend/types/search-trend.type";

/** 홈 띠를 눌러 검색 첫 화면으로 갈 때 붙이는 값(검색 화면은 이때 키보드를 올리지 않아 순위가 가려지지 않는다) */
export const SEARCH_FROM_HOME_TREND = "home_trend";

/** 홈 띠·검색 첫 화면에 보이는 순위 수 */
export const SEARCH_TREND_MAX = 10;

/**
 * 화면에 보일 순위(1~10, 순서대로). 빈 말·이상한 순위는 뺀다.
 * 비면 홈 띠는 그리지 않고, 검색 첫 화면은 예전 추천 검색어를 보인다
 */
export function visibleTrendItems(trends: SearchTrends | null | undefined): SearchTrendItem[] {
  if (!trends?.items?.length) return [];
  return trends.items
    .filter(
      (item) =>
        Number.isInteger(item.rank) &&
        item.rank >= 1 &&
        !!item.label?.trim() &&
        !!item.query?.trim(),
    )
    .sort((a, b) => a.rank - b.rank)
    .slice(0, SEARCH_TREND_MAX);
}

/** "2026-12-13" → "12.13 기준". 날짜를 모르면 null */
export function formatTrendBasis(basedOn: string | null | undefined): string | null {
  const match = basedOn?.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return `${match[1]}.${match[2]} 기준`;
}
