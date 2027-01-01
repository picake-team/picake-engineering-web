"use client";

import { LoginGate } from "@/apps/web-user/features/auth/components/LoginGate";
import { Spinner } from "@/apps/web-user/common/components/spinners/Spinner";
import { formatProductPrice } from "@/apps/web-user/features/product/utils/product-price.util";
import { useRef, useMemo } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Header from "@/apps/web-user/common/components/headers/Header";
import { useRecentProducts } from "@/apps/web-user/features/recent/hooks/queries/useRecentProducts";
import { useInfiniteScroll } from "@/apps/web-user/common/hooks/useInfiniteScroll";
import { flattenAndDeduplicateInfiniteData } from "@/apps/web-user/common/utils/pagination.util";
import { SalesStatus } from "@/apps/web-user/features/product/types/product.type";
import type { RecentProduct } from "@/apps/web-user/features/recent/apis/recent.api";
import { groupRecentProductsByViewedDate } from "@/apps/web-user/features/recent/utils/recent-group.util";
import { productHrefFrom } from "@/apps/web-user/features/product/utils/product-entry-point.util";
import { Icon } from "@/apps/web-user/common/components/icons";
import { formatAddress } from "@/apps/web-user/common/utils/address.util";
import { RecentProductsSkeleton } from "@/apps/web-user/common/components/skeleton/RecentProductsSkeleton";
import { EmptyState } from "@/apps/web-user/common/components/fallbacks/EmptyState";
import { LoadErrorState } from "@/apps/web-user/common/components/fallbacks/LoadErrorState";
import { smallPhotoUrl } from "@/apps/web-user/common/utils/photo-url.util";

export default function RecentPage() {
  return (
    <LoginGate
      message="로그인하면 최근 본 상품을 볼 수 있어요"
      entryPoint="mypage"
      header={<Header variant="back-title" title="최근 본 상품" />}
    >
      <RecentProducts />
    </LoginGate>
  );
}

function RecentProducts() {
  const router = useRouter();
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    isLoading,
    isError,
    refetch,
  } = useRecentProducts();

  useInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    loadMoreRef,
  });

  const products = flattenAndDeduplicateInfiniteData<RecentProduct>(data);
  const groupedProducts = useMemo(() => groupRecentProductsByViewedDate(products), [products]);

  return (
    <div>
      <Header variant="back-title" title="최근 본 상품" />

      <div className="px-5 pb-8">
        {isLoading ? (
          <RecentProductsSkeleton />
        ) : isError && !data ? (
          // 못 불러오면 "없어요" 대신 "다시 시도"(손님 화면 공통, F-65)
          <LoadErrorState fill onRetry={() => void refetch()} />
        ) : products.length === 0 ? (
          <EmptyState message="최근 본 상품이 없어요." fill />
        ) : (
          groupedProducts.map((group) => (
            <section key={group.date} className="mb-8">
              <h2 className="text-lg font-bold text-gray-900 mb-1.5 py-2.5">{group.date}</h2>
              <ul className="flex flex-col gap-4">
                {group.items.map((product) => (
                  <li key={product.id}>
                    <button
                      type="button"
                      onClick={() => router.push(productHrefFrom(product.id, "recent"))}
                      className="flex items-center gap-3 w-full text-left"
                    >
                      <div className="relative w-[96px] h-[96px] rounded-xl overflow-hidden bg-gray-100 shrink-0">
                        {product.images && product.images.length > 0 ? (
                          <Image
                            src={smallPhotoUrl(product.images[0])}
                            alt={product.name}
                            width={96}
                            height={96}
                            className={`w-full h-full object-cover ${product.salesStatus === SalesStatus.DISABLE ? "opacity-60" : ""}`}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
                            No Image
                          </div>
                        )}
                        {/* 다른 상품 목록 카드(CakeListItem)와 같게 판매중지를 보인다(P-03, 12-23) */}
                        {product.salesStatus === SalesStatus.DISABLE && (
                          <span className="absolute left-1.5 top-1.5 rounded-full bg-gray-900/70 px-[6px] py-[2px] text-2xs font-bold text-white">
                            판매중지
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 py-1">
                        <p className="text-sm text-gray-900 truncate">{product.name}</p>
                        <p className="text-sm font-bold text-gray-900">
                          {formatProductPrice(product)}
                        </p>
                        {product.totalReviewCount > 0 && (
                          <div className="flex items-center gap-4 mt-1 text-xs">
                            <span className="flex items-center text-gray-900 font-bold">
                              <Icon
                                name="star"
                                width={16}
                                height={16}
                                className="text-yellow-400"
                              />
                              {product.averageRating}
                            </span>
                            <span className="relative text-gray-500 after:content-[''] after:absolute after:top-1/2 after:left-[-8px] after:w-[1px] after:h-[8px] after:bg-gray-300 after:transform after:translate-y-[-50%]">
                              후기 {product.totalReviewCount}개
                            </span>
                          </div>
                        )}
                        <div className="inline-flex items-center gap-1 mt-2.5 py-1 px-2 text-[11px] font-bold text-gray-700 bg-gray-50 rounded-full max-w-full">
                          <span className="truncate">
                            {formatAddress(product.pickupAddress)} · {product.storeName}
                          </span>
                          <Icon
                            name="arrow"
                            width={16}
                            height={16}
                            className="text-gray-700 rotate-90 shrink-0"
                          />
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}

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
      </div>
    </div>
  );
}
