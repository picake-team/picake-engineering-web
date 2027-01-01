"use client";

import { Spinner } from "@/apps/web-user/common/components/spinners/Spinner";
import { useRef } from "react";
import { useLikedProducts } from "@/apps/web-user/features/like/hooks/queries/useLikedProducts";
import { Product } from "@/apps/web-user/features/product/types/product.type";
import { CakeListItem } from "@/apps/web-user/features/product/components/cards/CakeListItem";
import { useInfiniteScroll } from "@/apps/web-user/common/hooks/useInfiniteScroll";
import { flattenAndDeduplicateInfiniteData } from "@/apps/web-user/common/utils/pagination.util";
import { productHrefFrom } from "@/apps/web-user/features/product/utils/product-entry-point.util";
import { EmptyState } from "@/apps/web-user/common/components/fallbacks/EmptyState";
import { LoadErrorState } from "@/apps/web-user/common/components/fallbacks/LoadErrorState";

export function LikedProductListSection() {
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
  } = useLikedProducts();

  useInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    loadMoreRef,
  });

  const products = flattenAndDeduplicateInfiniteData<Product>(data);

  if (isError && !data)
    return <LoadErrorState fill fillOffset={60} onRetry={() => void refetch()} />;
  if (isLoading) return <></>;

  if (products.length === 0) {
    return <EmptyState message="저장한 상품이 없어요." fill fillOffset={60} />;
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-x-[7px] gap-y-6">
        {products.map((product) => (
          <CakeListItem
            key={product.id}
            product={product}
            href={productHrefFrom(product.id, "saved")}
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
