import { useQuery } from "@tanstack/react-query";
import { QUERY_STALE_TIME } from "@/apps/web-user/common/constants/query-cache.constants";
import { searchTrendApi } from "@/apps/web-user/features/search-trend/apis/search-trend.api";
import { searchTrendQueryKeys } from "@/apps/web-user/features/search-trend/constants/searchTrendQueryKeys.constant";
import type { SearchTrends } from "@/apps/web-user/features/search-trend/types/search-trend.type";

/**
 * 요즘 뜨는 검색어. 하루에 한 번 바뀌는 순위라 정적 값처럼 오래 둔다.
 * 못 받아도 알림을 띄우지 않는다 — 홈 띠는 안 보이고 검색 첫 화면은 추천 검색어가 나온다.
 * 홈은 서버가 미리 받은 값(initial)을 먼저 보여 띠가 늦게 끼어들며 화면이 밀리지 않게 한다
 */
export function useSearchTrends(initial?: SearchTrends | null) {
  return useQuery<SearchTrends>({
    queryKey: searchTrendQueryKeys.list(),
    queryFn: searchTrendApi.getSearchTrends,
    staleTime: QUERY_STALE_TIME.STATIC,
    retry: 1,
    initialData: initial ?? undefined,
    // 서버 값은 최대 10분 전 것이라 화면에 그대로 보이되 한 번 새로 받는다
    initialDataUpdatedAt: initial ? 0 : undefined,
  });
}
