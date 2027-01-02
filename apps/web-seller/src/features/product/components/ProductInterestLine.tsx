import type { ProductResponseDto } from "@/apps/web-seller/features/product/types/product.dto";
import { formatCount } from "@/apps/web-seller/features/statistics/utils/statistics-view.util";

/** 상품 목록 한 줄: 최근 30일 조회 수와 좋아요 수(기획 I-119). 휴대폰·PC 목록이 같이 쓴다 */
export function ProductInterestLine({ product }: { product: ProductResponseDto }) {
  return (
    <span className="truncate text-caption tabular-nums text-ink-600">
      조회 {formatCount(product.recentViewCount ?? 0, "회")} (30일) · 좋아요{" "}
      {formatCount(product.likeCount, "개")}
    </span>
  );
}
