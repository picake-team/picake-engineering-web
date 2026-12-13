import type {
  SearchTrendItem,
  SearchTrends,
} from "@/apps/web-user/features/search-trend/types/search-trend.type";

/** 홈 띠를 눌러 검색 첫 화면으로 갈 때 붙이는 값(검색 화면은 이때 키보드를 올리지 않아 순위가 가려지지 않는다) */
export const SEARCH_FROM_HOME_TREND = "home_trend";

/**
 * 검색 첫 화면의 요즘 뜨는 검색어를 눌러 검색할 때 붙이는 값(12-14).
 * 이 검색은 상품 이름에 그 말이 있을 때만 상품 탭, 아니면 맞는 디자인이 있으면 디자인 탭을 먼저 연다
 */
export const SEARCH_FROM_TREND = "trend";

/**
 * 검색어의 말(케이크 빼고)이 상품 이름 하나에 모두 있는지. 띄어쓰기는 보지 않는다("레드 벨벳" = 레드벨벳).
 * 한 글자 말(꽃·돌)은 이름 속 말의 첫 글자일 때만("소용돌이 롤"은 돌이 아니다)
 */
export function productNamesMatch(names: readonly string[], term: string): boolean {
  const tokens = term
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/(케이크|케익)$/, ""))
    .filter(Boolean);
  if (!tokens.length) return false;
  return names.some((name) => {
    const lower = name.toLowerCase();
    const compact = lower.replace(/\s+/g, "");
    const words = lower.split(/[^0-9a-z가-힣]+/).filter(Boolean);
    return tokens.every((t) =>
      t.length >= 2
        ? compact.includes(t)
        : words.some((w) => w.startsWith(t) && !w.startsWith(t + t)),
    );
  });
}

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
