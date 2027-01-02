"use client";

import { Spinner } from "@/apps/web-user/common/components/spinners/Spinner";
import { useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImageSlider } from "@/apps/web-user/common/components/sliders/ImageSlider";
import { useStoreList } from "@/apps/web-user/features/store/hooks/queries/useStoreList";
import { StoreInfo, StoreListFilter } from "@/apps/web-user/features/store/types/store.type";
import { useInfiniteScroll } from "@/apps/web-user/common/hooks/useInfiniteScroll";
import { flattenAndDeduplicateInfiniteData } from "@/apps/web-user/common/utils/pagination.util";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { Icon } from "@/apps/web-user/common/components/icons";
import { LikePop } from "@/apps/web-user/common/components/motion/LikePop";
import { useOptimisticStoreLike } from "@/apps/web-user/features/like/hooks/useOptimisticStoreLike";
import { shortenAddress } from "@/apps/web-user/common/utils/address.util";
import { useLocationWhenNeeded } from "@/apps/web-user/common/hooks/useLocationWhenNeeded";
import { useUserLocation } from "@/apps/web-user/common/hooks/useUserLocation";
import { useRegionFilter } from "@/apps/web-user/common/hooks/useRegionFilter";
import { calculateDistance, formatDistance } from "@/apps/web-user/common/utils/distance.util";
import { useAuthStore } from "@/apps/web-user/common/store/auth.store";
import { useLoginSheetStore } from "@/apps/web-user/common/store/login-sheet.store";
import { EmptyState } from "@/apps/web-user/common/components/fallbacks/EmptyState";
import { LoadErrorState } from "@/apps/web-user/common/components/fallbacks/LoadErrorState";
import type { MapListSortBy } from "@/apps/web-user/features/store/utils/map.util";
import type { ProductEntryPoint } from "@/apps/web-user/common/types/analytics.type";
import { smallPhotoUrl } from "@/apps/web-user/common/utils/photo-url.util";

interface SearchStoreListSectionProps {
  search?: string;
  filter?: StoreListFilter;
  sortBy?: MapListSortBy;
  /** 상품 사진을 눌러 상세로 갈 때의 entry_point. 검색어 없이 홈 카테고리로 왔으면 "category" */
  entryPoint?: Extract<ProductEntryPoint, "search" | "category">;
  /** 검색 결과 개수를 상위(검색 화면)로 보고 — 애널리틱스 이벤트용 */
  onResultCountChange?: (count: number) => void;
}

export function SearchStoreListSection({
  search,
  filter,
  sortBy = "distance",
  entryPoint = "search",
  onResultCountChange,
}: SearchStoreListSectionProps) {
  const router = useRouter();
  const loadMoreRef = useRef<HTMLDivElement>(null);
  // 하트는 누르자마자 바뀌고, 저장이 실패하면 되돌린다
  const storeLike = useOptimisticStoreLike();
  const { location: userLocation } = useUserLocation();
  // 거리순이면 위치가 필요한 때라 이 화면에서 한 번 묻는다(2026-11-16 — 첫 화면에서는 묻지 않음)
  useLocationWhenNeeded(sortBy === "distance");
  // 맨 위 헤더에서 고른 동네의 가게만(홈·상품 탭과 같은 거르기)
  const { regions, isRegionSettled } = useRegionFilter();
  const { isAuthenticated } = useAuthStore();
  const openLoginSheet = useLoginSheetStore((s) => s.openLoginSheet);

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
  } = useStoreList({
    search,
    ...filter,
    // "거리순"은 내 위치를 알 때만 서버 거리순, 모르면(거부했거나 받기 전) 인기순.
    // "별점순"은 서버 별점순(받은 20곳 안에서만 다시 줄 세우면 다음 쪽을 받을 때마다 자리가 바뀌었다, 12-23)
    ...(sortBy === "distance" && userLocation
      ? {
          sortBy: "distance",
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
        }
      : sortBy === "review"
        ? { sortBy: "rating_avg" }
        : { sortBy: "popular" }),
    regions,
    enabled: isRegionSettled,
  });
  const totalCount = data?.pages[0]?.meta.totalItems;

  // 개수가 같아도 새 결과를 받을 때마다 알린다(필터를 적용해 개수가 그대로면 "필터 적용" 이벤트가 빠지던 것)
  useEffect(() => {
    if (totalCount != null) onResultCountChange?.(totalCount);
  }, [totalCount, dataUpdatedAt, onResultCountChange]);

  const handleLike = (e: React.MouseEvent, store: StoreInfo) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      openLoginSheet("like_button");
      return;
    }
    storeLike.toggle(store);
  };

  useInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    loadMoreRef,
  });

  const stores = flattenAndDeduplicateInfiniteData<StoreInfo>(data);

  if (isLoading) return <></>;

  if (isError && !data) return <LoadErrorState fill onRetry={() => void refetch()} />;
  if (stores.length === 0) {
    return <EmptyState message="검색 결과가 없어요." fill />;
  }

  return (
    <>
      <p className="text-sm text-gray-500 py-3 font-bold">
        총 <span className="text-gray-900">{totalCount ?? stores.length}</span>개
      </p>
      <ul className="flex flex-col gap-10">
        {stores.map((store) => (
          <li key={store.id}>
            <Link href={PATHS.STORE.DETAIL(store.id)} className="press-bg py-[10px] block bg-white">
              {/* 스토어 정보 상단 */}
              <div className="flex items-center gap-[11px]">
                <div className="w-[36px] h-[36px] rounded-full overflow-hidden bg-gray-100 shrink-0">
                  {store.logoImageUrl ? (
                    <Image
                      src={smallPhotoUrl(store.logoImageUrl)}
                      alt={store.name}
                      width={36}
                      height={36}
                      className="object-cover w-full h-full"
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-200" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-gray-900 truncate">{store.name}</p>
                  {store.totalReviewCount > 0 && (
                    <div className="flex items-center gap-[16px] mt-0.5 text-xs text-gray-500 font-bold">
                      <span className="flex items-center gap-1">
                        <Icon name="star" width={16} height={16} className="text-yellow-400" />
                        {store.averageRating}
                      </span>
                      <span className="relative after:content-[''] after:absolute after:top-1/2 after:left-[-8px] after:w-[1px] after:h-[8px] after:bg-gray-300 after:transform after:translate-y-[-50%]">
                        후기 {store.totalReviewCount}개
                      </span>
                    </div>
                  )}
                </div>
                <button
                  onClick={(e) => handleLike(e, store)}
                  aria-label={`${storeLike.isLiked(store) ? "저장 취소" : "저장"} ${storeLike.likeCount(store)}`}
                  className="flex items-center gap-1 px-2 py-[6px] border border-gray-100 rounded-xl shrink-0"
                >
                  <LikePop liked={storeLike.isLiked(store)}>
                    <Icon
                      name={storeLike.isLiked(store) ? "favoriteFilled" : "favorite"}
                      width={18}
                      height={18}
                      className={storeLike.isLiked(store) ? "text-primary" : "text-gray-900"}
                    />
                  </LikePop>
                  <span className="text-sm text-gray-900 font-bold">
                    {storeLike.likeCount(store)}
                  </span>
                </button>
              </div>
              {/* 위치 */}
              <div className="flex items-center gap-1 mt-3 mb-[10px]">
                <Icon
                  name="location"
                  width={16}
                  height={16}
                  className="text-primary-300 shrink-0"
                />
                {userLocation !== null && (
                  <>
                    <span className="text-sm text-gray-900">
                      {formatDistance(
                        calculateDistance(
                          userLocation.latitude,
                          userLocation.longitude,
                          store.latitude,
                          store.longitude,
                        ),
                      )}
                    </span>
                    <span className="text-sm text-gray-900">·</span>
                  </>
                )}
                <span className="text-sm text-gray-900 truncate">
                  {shortenAddress(store.roadAddress)}
                </span>
              </div>
              {store.productRepresentativeImages.length > 0 && (
                <ImageSlider
                  images={store.productRepresentativeImages.map((item) => ({
                    id: item.productId,
                    url: item.imageUrl,
                  }))}
                  imageWidth={160}
                  imageHeight={120}
                  edgeToEdge={20}
                  onImageClick={(image) =>
                    router.push(`${PATHS.PRODUCT.DETAIL(image.id)}?entry_point=${entryPoint}`)
                  }
                />
              )}
            </Link>
          </li>
        ))}
      </ul>
      {hasNextPage && (
        <div ref={loadMoreRef} className="flex justify-center items-center py-8 min-h-[100px]">
          {isFetchingNextPage && (
            <div className="flex flex-col items-center gap-3 text-sm text-gray-400">
              <Spinner size={16} className="text-gray-300" />
              <span>더 많은 가게를 불러오는 중...</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
