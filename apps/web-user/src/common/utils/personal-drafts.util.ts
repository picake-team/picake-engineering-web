import { QUOTE_DRAFT_STORAGE_KEY } from "@/apps/web-user/features/quote/constants/quote.constant";
import {
  RECENT_SEARCHES_EVENT,
  RECENT_SEARCHES_KEY,
} from "@/apps/web-user/features/search/hooks/useRecentSearches";
import { RESERVATION_DRAFT_DB_NAME } from "@/apps/web-user/features/product/utils/reservation-draft.util";

/** 쓰던 글을 지웠다는 신호 — 이미 열려 있는 요청서 저장소(메모리)도 비우게 한다 */
export const PERSONAL_DRAFTS_CLEARED_EVENT = "picake:personal-drafts-cleared";

/**
 * 손님이 직접 로그아웃하거나 탈퇴할 때 이 기기에 남은 쓰던 글을 지운다(12-23 검토).
 * 견적 요청서(사진·설명·동네)와 로그인 전에 고른 예약(이름·휴대폰·사진)이 남아, 같은 기기를 다음에 쓰는 사람이
 * "이어 쓰기" 창에서 볼 수 있었다. 최근 검색어도 같은 까닭으로 지운다. 로그인이 끝나(401) 저절로 로그아웃된 경우는 지우지 않는다 — 다시 로그인해 이어 쓴다.
 */
export function clearPersonalDrafts(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(QUOTE_DRAFT_STORAGE_KEY);
    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // 저장소가 막힌 브라우저에는 남은 것도 없다
  }
  try {
    window.indexedDB?.deleteDatabase(RESERVATION_DRAFT_DB_NAME);
  } catch {
    // 위와 같음
  }
  try {
    window.dispatchEvent(new Event(PERSONAL_DRAFTS_CLEARED_EVENT));
    window.dispatchEvent(new Event(RECENT_SEARCHES_EVENT));
  } catch {
    // 이벤트를 못 쓰는 환경(시험)
  }
}
