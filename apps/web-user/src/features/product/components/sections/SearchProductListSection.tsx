"use client";

import { Spinner } from "@/apps/web-user/common/components/spinners/Spinner";
import { useEffect, useRef } from "react";
import { useProductList } from "@/apps/web-user/features/product/hooks/queries/useProductList";
import {
  SortBy,
  Product,
  ProductCategoryType,
} from "@/apps/web-user/features/product/types/product.type";
import type { MapListSortBy } from "@/apps/web-user/features/store/utils/map.util";
import { CakeListItem } from "@/apps/web-user/features/product/components/cards/CakeListItem";
import { useInfiniteScroll } from "@/apps/web-user/common/hooks/useInfiniteScroll";
import { flattenAndDeduplicateInfiniteData } from "@/apps/web-user/common/utils/pagination.util";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { RegionEmptyState } from "@/apps/web-user/common/components/region/RegionEmptyState";
import { LoadErrorState } from "@/apps/web-user/common/components/fallbacks/LoadErrorState";
import type { ProductEntryPoint } from "@/apps/web-user/common/types/analytics.type";
import { useLocationWhenNeeded } from "@/apps/web-user/common/hooks/useLocationWhenNeeded";
import { useUserLocation } from "@/apps/web-user/common/hooks/useUserLocation";
import { useRegionFilter } from "@/apps/web-user/common/hooks/useRegionFilter";

interface SearchProductListSectionProps {
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  productCategoryTypes?: ProductCategoryType[];
  /** 필터 "사이즈"(도시락·미니·1호…) */
  sizes?: string[];
  sortBy?: MapListSortBy;
  /** 상품 상세 view_product_detail의 entry_point. 검색어 없이 홈 카테고리로 왔으면 "category" */
  entryPoint?: Extract<ProductEntryPoint, "search" | "category">;
  /** 결과가 없을 때 견적 요청서에 옮겨 줄 말. 손님이 친 그대로("2호 저당 케이크" — `search`는 조건을 뺀 말) */
  emptySearchTerm?: string;
  /** 결과가 없을 때 문구 아래에 이어 보일 것(바로 예약할 수 있는 케이크, 2027-01-02). 있으면 문구가 화면을 채우지 않는다 */
  belowEmpty?: React.ReactNode;
  /**
   * 검색 결과 개수를 상위(검색 화면)로 보고 — 애널리틱스 이벤트용.
   * 첫 쪽 상품 이름도 같이 준다(요즘 뜨는 검색어로 왔을 때 상품 이름이 맞는지 보고 탭을 고른다, 12-14)
   */
  onResultCountChange?: (count: number, names: string[]) => void;
}

/**
 * 필터 정렬 → 서버 정렬. "거리순"은 내 위치를 알 때만 진짜 거리순이고, 모르면 이 화면에서 한 번 묻는다
 * (useLocationWhenNeeded, 2026-11-16 — 첫 화면에서는 묻지 않음). 거부하거나 받기 전에는 인기순으로 보낸다
 */
function toProductSortBy(sortBy: MapListSortBy, hasLocation: boolean): SortBy {
  if (sortBy === "review") return SortBy.RATING_AVG;
  return sortBy === "distance" && hasLocation ? SortBy.DISTANCE : SortBy.POPULAR;
}

export function SearchProductListSection({
  search,
  minPrice,
  maxPrice,
  productCategoryTypes,
  sizes,
  sortBy = "distance",
  entryPoint = "search",
  emptySearchTerm,
  belowEmpty,
  onResultCountChange,
}: SearchProductListSectionProps) {
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const { location } = useUserLocation();
  useLocationWhenNeeded(sortBy === "distance");
  const apiSortBy = toProductSortBy(sortBy, location != null);
  // 맨 위 헤더에서 고른 동네의 가게 상품만(홈과 같은 거르기)
  const { regions, isRegionSettled } = useRegionFilter();

  const {
    data,
    dataUpdatedAt,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    isLoading,
    isError,
    refetch,
  } = useProductList({
    search: search?.trim() || undefined,
    sortBy: apiSortBy,
    minPrice,
    maxPrice,
    productCategoryTypes,
    sizes,
    latitude: apiSortBy === SortBy.DISTANCE ? location?.latitude : undefined,
    longitude: apiSortBy === SortBy.DISTANCE ? location?.longitude : undefined,
    regions,
    enabled: isRegionSettled,
  });

  useInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    loadMoreRef,
  });

  const products = flattenAndDeduplicateInfiniteData<Product>(data);
  const totalCount = data?.pages[0]?.meta.totalItems;

  // 개수가 같아도 새 결과를 받을 때마다 알린다(필터를 적용해 개수가 그대로면 "필터 적용" 이벤트가 빠지던 것)
  useEffect(() => {
    if (totalCount == null) return;
    const firstPage = data?.pages[0]?.data as Product[] | undefined;
    onResultCountChange?.(totalCount, firstPage?.map((p) => p.name) ?? []);
  }, [totalCount, dataUpdatedAt, onResultCountChange]);

  if (isError && !data) return <LoadErrorState fill onRetry={() => void refetch()} />;
  if (isLoading) return <></>;

  if (products.length === 0) {
    // 검색어·조건 없이 동네로만 본 목록(홈 동네 칸·"더 보기")이 비면 홈 목록처럼 "이 동네엔 아직…" + 전체 지역 보기
    const regionOnly =
      !!regions &&
      !search?.trim() &&
      minPrice == null &&
      maxPrice == null &&
      !productCategoryTypes?.length &&
      !sizes?.length;
    return (
      <>
        <RegionEmptyState
          filtered={regionOnly}
          fill={!belowEmpty}
          entryPoint="search"
          emptyMessage="검색 결과가 없어요."
          searchTerm={emptySearchTerm}
        />
        {belowEmpty}
      </>
    );
  }

  return (
    <>
      <p className="text-sm text-gray-500 py-3 font-bold">
        총 <span className="text-gray-900">{totalCount ?? products.length}</span>개
      </p>
      <div className="grid grid-cols-2 gap-x-[7px] gap-y-6">
        {products.map((product) => (
          <CakeListItem
            key={product.id}
            product={product}
            href={`${PATHS.PRODUCT.DETAIL(product.id)}?entry_point=${entryPoint}`}
          />
        ))}
      </div>
      {hasNextPage && (
        <div ref={loadMoreRef} className="flex justify-center items-center py-8 min-h-[100px]">
          {isFetchingNextPage && (
            <div className="flex flex-col items-center gap-3 text-sm text-gray-400">
              <Spinner size={16} className="text-gray-300" />
              <span>더 많은 상품을 불러오는 중...</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
