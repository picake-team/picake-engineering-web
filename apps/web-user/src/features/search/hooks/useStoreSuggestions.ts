import { useEffect, useMemo, useState } from "react";
import { useStoreList } from "@/apps/web-user/features/store/hooks/queries/useStoreList";
import type { SearchSuggestion } from "@/apps/web-user/features/search/utils/search-suggest.util";
import {
  pickStoreSuggestions,
  storeSuggestTerm,
  type StoreSuggestion,
} from "@/apps/web-user/features/search/utils/store-suggest.util";

/** 글자를 칠 때마다 묻지 않고 잠깐 멈췄을 때만 묻는다 */
const TYPING_PAUSE_MS = 250;

/**
 * 치는 중인 말이 가게 이름이면 그 가게(2027-01-02, 네이버지도·캐치테이블처럼 자동완성 맨 위에).
 * 이름을 다 치지 않아도 나오고, 다음 글자를 치는 동안에는 받아 둔 가게를 그 글자로 바로 다시 거른다
 */
export function useStoreSuggestions(
  query: string,
  keywordSuggestions: readonly SearchSuggestion[],
): StoreSuggestion[] {
  const wanted = storeSuggestTerm(query);
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(wanted), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [wanted]);

  const { data } = useStoreList({
    search: term,
    sortBy: "popular",
    limit: 10,
    enabled: !!term,
  });
  const isKnownWord = keywordSuggestions.some((row) => row.kind === "keyword");
  return useMemo(
    () =>
      wanted && term ? pickStoreSuggestions(data?.pages[0]?.data ?? [], query, isKnownWord) : [],
    [data, query, term, wanted, isKnownWord],
  );
}
