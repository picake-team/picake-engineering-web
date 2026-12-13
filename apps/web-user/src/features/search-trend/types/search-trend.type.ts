/**
 * 요즘 뜨는 검색어(2026-12-13 운영자 결정) API 타입 — 백엔드 consumer search-trend 응답과 같다.
 * 네이버 데이터랩 검색어 트렌드(NAVER API HUB)로 케이크 관련 검색어가 지난주보다 얼마나 더 찾아지는지 매긴 순위.
 * 우리 서비스 검색 기록은 섞지 않는다
 */

/** 어제 순위와 비교: 올랐음 · 내렸음 · 그대로 · 새로 듦 */
export type SearchTrendChange = "up" | "down" | "same" | "new";

export interface SearchTrendItem {
  /** 1~10 */
  rank: number;
  /** 화면에 보이는 말(실제 검색어 그대로, 예: "크리스마스 케이크") */
  label: string;
  /** 누르면 찾을 말 */
  query: string;
  change: SearchTrendChange;
}

export interface SearchTrends {
  /** 순위를 매긴 마지막 날(YYYY-MM-DD, 한국 날짜). 받지 못했으면 null */
  basedOn: string | null;
  items: SearchTrendItem[];
}
