import { useQuery } from "@tanstack/react-query";
import { QUERY_STALE_TIME } from "@/apps/web-user/common/constants/query-cache.constants";
import { storeApi } from "@/apps/web-user/features/store/apis/store.api";
import { storeQueryKeys } from "@/apps/web-user/features/store/constants/storeQueryKeys.constant";
import type { StoreListResponse } from "@/apps/web-user/features/store/types/store.type";

/** 홈이 서버에서 미리 받을 때도 같은 조건(app/page.tsx) */
export const NEWEST_STORES_PARAMS = { sortBy: "latest", page: 1, limit: 10 } as const;

/** 새로 들어온 순 가게 열 곳. 홈은 서버가 미리 받은 값(initial)을 먼저 보여 칸이 늦게 끼어들지 않게 한다 */
export function useNewestStores(initial?: StoreListResponse | null) {
  return useQuery({
    queryKey: storeQueryKeys.newest(),
    queryFn: () => storeApi.getList(NEWEST_STORES_PARAMS),
    staleTime: QUERY_STALE_TIME.STATIC,
    retry: 1,
    initialData: initial ?? undefined,
    initialDataUpdatedAt: initial ? 0 : undefined,
  });
}
