/**
 * 요즘 뜨는 검색어 React Query 키
 */
export const searchTrendQueryKeys = {
  all: ["search-trend"] as const,
  list: () => [...searchTrendQueryKeys.all, "list"] as const,
} as const;
