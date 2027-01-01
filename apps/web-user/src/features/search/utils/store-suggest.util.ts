import { matchHangul } from "@/apps/web-user/common/utils/hangul-match.util";
import {
  COMMON_STORE_WORDS,
  canBeStoreName,
} from "@/apps/web-user/features/search/utils/store-name-match.util";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

/** 자동완성에 나오는 가게 한 줄 */
export interface StoreSuggestion {
  store: StoreInfo;
  /** 이름에서 굵게 보일 곳 [start, end) */
  highlight: [number, number];
}

const MAX_STORES = 3;

/**
 * 치는 중인 말로 서버에 물어볼 가게 이름. 물어볼 것이 아니면 빈 글.
 * 한글은 마지막 글자가 아직 덜 쳐졌을 수 있어("마음샘ㅍ", "마음새") 세 글자부터는 마지막 글자를 빼고 묻고,
 * 받은 가게를 아래에서 다시 거른다
 */
export function storeSuggestTerm(query: string): string {
  const typed = query.replace(/\s+/g, " ").trim();
  // "케이"·"베이"처럼 흔한 말을 치는 중이면 묻지 않는다(가게가 잠깐 보였다 사라진다)
  const typingCommonWord = COMMON_STORE_WORDS.some((word) => matchHangul(typed, word)?.start === 0);
  if (!canBeStoreName(typed) || typingCommonWord) return "";
  const letters = [...typed];
  return letters.length >= 3 ? letters.slice(0, -1).join("").trim() : typed;
}

/**
 * 받은 가게 가운데 친 말이 이름에 맞는 곳(3곳까지). "레터링"처럼 아는 검색어를 치는 중이면
 * 그 말로 시작하는 가게만 보인다 — 이름 가운데에만 들어 있는 가게는 찾는 가게가 아니기 쉽다
 */
export function pickStoreSuggestions(
  stores: readonly StoreInfo[],
  query: string,
  isKnownWord: boolean,
): StoreSuggestion[] {
  return stores
    .flatMap((store): StoreSuggestion[] => {
      const match = matchHangul(query, store.name);
      if (!match || (isKnownWord && match.start > 0)) return [];
      return [{ store, highlight: [match.start, match.end] }];
    })
    .slice(0, MAX_STORES);
}
