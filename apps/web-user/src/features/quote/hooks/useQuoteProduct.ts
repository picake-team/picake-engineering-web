import { useQuery } from "@tanstack/react-query";
import { QUERY_STALE_TIME } from "@/apps/web-user/common/constants/query-cache.constants";
import { isGoneError } from "@/apps/web-user/common/utils/keep-placeholder.util";
import { productApi } from "@/apps/web-user/features/product/apis/product.api";
import { productQueryKeys } from "@/apps/web-user/features/product/constants/productQueryKeys.constant";
import type { Product } from "@/apps/web-user/features/product/types/product.type";

/**
 * 상품 화면에서 연 요청서의 상품(이름·사진·값·크기). 상품 화면과 같은 캐시라 거기서 왔으면 바로 보인다.
 * 못 불러와도 알림 창을 띄우지 않는다 — 정해 둔 크기 칸으로 이어 쓸 수 있다
 */
export function useQuoteProduct(productId: string | undefined) {
  const { data, isLoading, error, refetch } = useQuery<Product>({
    queryKey: productQueryKeys.detail(productId ?? ""),
    queryFn: () => productApi.getProductDetail(productId as string),
    enabled: !!productId,
    staleTime: QUERY_STALE_TIME.DETAIL,
    retry: (count, e) => count < 1 && !isGoneError(e),
  });
  return {
    product: (productId && data) || null,
    isLoading,
    /** 쓰는 사이 사장님이 상품을 지우거나 숨겼다 */
    isGone: isGoneError(error),
    refetch,
  };
}
