"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/apps/web-user/common/components/icons";
import { FadeInImage } from "@/apps/web-user/common/components/motion/FadeInImage";
import { usePrefetchOnVisible } from "@/apps/web-user/common/hooks/usePrefetchOnVisible";
import { formatAddress } from "@/apps/web-user/common/utils/address.util";
import { ProductLikeButton } from "@/apps/web-user/features/product/components/cards/ProductLikeButton";
import { Product, SalesStatus } from "@/apps/web-user/features/product/types/product.type";
import {
  formatProductPrice,
  getProductDiscountRate,
} from "@/apps/web-user/features/product/utils/product-price.util";
import { smallPhotoUrl } from "@/apps/web-user/common/utils/photo-url.util";

/**
 * 3열 격자의 작은 상품 카드(홈 "바로 예약할 수 있는 케이크", 12-06 운영자 8번).
 * 사진 · 이름(두 줄까지) · 할인율+가격(상품 상세와 같은 모양) · "동네 · 가게" 회색 한 줄 · 후기가 있을 때만 별점.
 * 가게로 가는 알약 버튼은 두지 않는다(작은 카드 안 두 번째 누름 칸은 잘못 누르기 쉬워서, 가게는 상세에서).
 */
export function CakeGridCard({ product, href }: { product: Product; href: string }) {
  const router = useRouter();
  const cardRef = usePrefetchOnVisible<HTMLDivElement>(href);
  const discountRate = getProductDiscountRate(product.originalPrice, product.salePrice);

  return (
    <div
      ref={cardRef}
      role="link"
      tabIndex={0}
      aria-label={product.name}
      onClick={() => router.push(href)}
      onKeyDown={(e) => {
        // 카드 안 하트에서 누른 Enter는 하트 몫이다
        if (e.key === "Enter" && e.target === e.currentTarget) router.push(href);
      }}
      className="press min-w-0 cursor-pointer bg-white"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-[10px] bg-gray-50">
        {product.images && product.images.length > 0 ? (
          <FadeInImage
            src={smallPhotoUrl(product.images[0])}
            alt={product.name}
            fill
            sizes="212px"
            className={`object-cover ${product.salesStatus === SalesStatus.DISABLE ? "opacity-60" : ""}`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-gray-400">
            No Image
          </div>
        )}
        {product.salesStatus === SalesStatus.DISABLE && (
          <span className="absolute left-[6px] top-[6px] rounded-full bg-gray-900/70 px-[6px] py-[2px] text-2xs font-bold text-white">
            판매중지
          </span>
        )}
        {/* 하트는 22로 작게, 누르는 칸은 32 */}
        <ProductLikeButton
          product={product}
          iconSize={22}
          className="bottom-[1px] right-[1px] flex h-[32px] w-[32px] items-center justify-center"
        />
      </div>
      <p className="mt-2 line-clamp-2 break-keep text-2sm leading-[18px] text-gray-900">
        {product.name}
      </p>
      {/* 좁은 폭(320)에서 "25% 30,000원~"이 넘치면 할인율이 한 줄 위로 */}
      <p className="flex flex-wrap gap-x-[3px] text-2sm font-bold leading-[19px] text-gray-900">
        {discountRate != null && <span className="text-primary">{discountRate}%</span>}
        <span className="whitespace-nowrap">{formatProductPrice(product)}</span>
      </p>
      <p className="mt-[2px] truncate text-xs text-gray-500">
        {formatAddress(product.pickupAddress)} · {product.storeName}
      </p>
      {product.totalReviewCount > 0 && (
        <p className="mt-[2px] flex items-center gap-[2px] text-xs">
          <Icon name="star" width={12} height={12} className="text-yellow-400" />
          <span className="font-bold text-gray-900">{product.averageRating}</span>
          <span className="text-gray-500">({product.totalReviewCount})</span>
        </p>
      )}
    </div>
  );
}
