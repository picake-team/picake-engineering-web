"use client";

import { useMemo } from "react";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { StoreRowCard } from "@/apps/web-user/features/store/components/cards/StoreRowCard";
import { useStoreList } from "@/apps/web-user/features/store/hooks/queries/useStoreList";
import {
  canBeStoreName,
  pickNamedStores,
} from "@/apps/web-user/features/search/utils/store-name-match.util";

const MAX_ROWS = 3;

/**
 * 검색한 말이 가게 이름이면 상품 결과 위에 그 가게를 보인다(2027-01-02, 캐치테이블·29CM처럼 이름이 맞는 가게를 맨 위로).
 * 가게를 콕 집어 찾는 것이라 고른 동네로 거르지 않는다. 맞는 가게가 없으면 아무것도 그리지 않는다
 */
export function NamedStoreRows({ term }: { term: string }) {
  const { data } = useStoreList({
    search: term,
    sortBy: "popular",
    limit: 10,
    enabled: canBeStoreName(term),
  });
  const stores = useMemo(
    () => pickNamedStores(data?.pages[0]?.data ?? [], term).slice(0, MAX_ROWS),
    [data, term],
  );
  if (stores.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2 pb-2">
      {stores.map((store) => (
        <li key={store.id}>
          <StoreRowCard
            store={store}
            onClick={() =>
              trackEvent("engage_search_store", {
                store_id: store.id,
                keyword: term,
                source: "result",
                page: "search",
              })
            }
          />
        </li>
      ))}
    </ul>
  );
}
