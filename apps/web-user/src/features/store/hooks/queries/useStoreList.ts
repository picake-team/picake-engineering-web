import { useInfiniteQuery } from "@tanstack/react-query";
import { coarseCoord } from "@/apps/web-user/common/utils/coarse-coords.util";
import { storeApi } from "@/apps/web-user/features/store/apis/store.api";
import { storeQueryKeys } from "@/apps/web-user/features/store/constants/storeQueryKeys.constant";
import { sortStoresForMapList } from "@/apps/web-user/features/store/utils/map.util";
import {
  StoreListResponse,
  StoreListFilter,
} from "@/apps/web-user/features/store/types/store.type";

export function useStoreList({
  search,
  limit = 20,
  sizes,
  minPrice,
  maxPrice,
  productCategoryTypes,
  sortBy,
  latitude,
  longitude,
  regions,
  enabled = true,
}: {
  search?: string;
  limit?: number;
  sortBy?: string;
  /** 거리순일 때만 기준점 */
  latitude?: number;
  longitude?: number;
  /** 동네 거르기(buildRegionsParam 값) */
  regions?: string;
  /** 동네 복원을 기다리는 동안 false */
  enabled?: boolean;
} & StoreListFilter = {}) {
  const query = useInfiniteQuery<StoreListResponse>({
    queryKey: storeQueryKeys.list({
      search,
      sizes,
      minPrice,
      maxPrice,
      productCategoryTypes,
      sortBy,
      latitude,
      longitude,
      regions,
    }),
    queryFn: async ({ pageParam = 1 }) => {
      const near =
        sortBy === "distance" && latitude != null && longitude != null
          ? { latitude, longitude }
          : null;
      const page = await storeApi.getList({
        search,
        page: pageParam as number,
        limit,
        sizes,
        minPrice,
        maxPrice,
        productCategoryTypes,
        sortBy,
        ...(near
          ? { latitude: coarseCoord(near.latitude), longitude: coarseCoord(near.longitude) }
          : {}),
        ...(regions ? { regions } : {}),
      });
      // 서버에는 어림한 위치(약 100m)만 보내니, 화면에 보이는 거리("350m")와 순서가 맞게 받은 쪽 안에서 다시 줄 세운다
      return near ? { ...page, data: sortStoresForMapList(page.data, "distance", near) } : page;
    },
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNext ? lastPage.meta.currentPage + 1 : undefined,
    initialPageParam: 1,
    enabled,
    // 검색 화면은 검색어가 있거나 홈 카테고리로 왔을 때만 이 목록을 그린다.
    // 검색어로 막으면 카테고리로 본 "스토어" 탭이 늘 "검색 결과가 없어요"가 된다(서버는 검색어 없이 필터만으로도 찾는다)
  });
  // 조회 실패는 목록 화면이 "불러오지 못했어요 · 다시 시도"로 알린다(오류 창 없음)

  return query;
}
