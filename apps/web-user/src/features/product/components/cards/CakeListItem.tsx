"use client";

import { formatProductPrice } from "@/apps/web-user/features/product/utils/product-price.util";
import { FadeInImage } from "@/apps/web-user/common/components/motion/FadeInImage";
import { useRouter } from "next/navigation";
import { Product, SalesStatus } from "@/apps/web-user/features/product/types/product.type";
import { Icon } from "@/apps/web-user/common/components/icons";
import { formatAddress } from "@/apps/web-user/common/utils/address.util";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { usePrefetchOnVisible } from "@/apps/web-user/common/hooks/usePrefetchOnVisible";
import { ProductLikeButton } from "@/apps/web-user/features/product/components/cards/ProductLikeButton";
import { smallPhotoUrl } from "@/apps/web-user/common/utils/photo-url.util";

interface CakeListItemProps {
  product: Product;
  /** 카드를 눌렀을 때 이동할 상품 상세 주소 (진입 경로 쿼리 포함). 카드가 보이면 미리 받아둔다. */
  href: string;
}

export function CakeListItem({ product, href }: CakeListItemProps) {
  const router = useRouter();
  const cardRef = usePrefetchOnVisible<HTMLDivElement>(href);

  const handleStoreClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    router.push(PATHS.STORE.DETAIL(product.storeId));
  };

  return (
    <div
      ref={cardRef}
      role="link"
      tabIndex={0}
      aria-label={product.name}
      onClick={() => router.push(href)}
      onKeyDown={(e) => {
        // 카드 안 하트·가게 버튼에서 누른 Enter는 그 버튼 몫이다
        if (e.key === "Enter" && e.target === e.currentTarget) router.push(href);
      }}
      // 최소 폭 164를 두지 않는다 — 폭 320에서 두 줄 격자 한 칸이 136이라 옆 카드와 겹쳤다(2027-01-02)
      className="press min-w-0 bg-white cursor-pointer"
    >
      <div className="w-full aspect-square relative overflow-hidden rounded-xl bg-gray-50">
        {product.images && product.images.length > 0 ? (
          <FadeInImage
            src={smallPhotoUrl(product.images[0])}
            alt={product.name}
            fill
            sizes="164px"
            className={`object-cover ${product.salesStatus === SalesStatus.DISABLE ? "opacity-60" : ""}`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm font-semibold">
            No Image
          </div>
        )}
        {product.salesStatus === SalesStatus.DISABLE && (
          <span className="absolute left-2 top-2 rounded-full bg-gray-900/70 px-[8px] py-[3px] text-xs font-bold text-white">
            판매중지
          </span>
        )}
        <ProductLikeButton
          product={product}
          iconSize={28}
          className="bottom-3 right-3 h-[28px] w-[28px]"
        />
      </div>
      <div className="mb-[10px] pt-2">
        <div className="mb-[2px] text-sm text-gray-900">
          <p>{product.name}</p>
          <p className="font-bold">{formatProductPrice(product)}</p>
        </div>
        {product.totalReviewCount > 0 && (
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-[2px] text-gray-900 font-bold">
              <Icon name="star" width={16} height={16} className="text-yellow-400" />
              {product.averageRating}
            </span>
            <span className="relative text-gray-500 after:content-[''] after:absolute after:top-1/2 after:left-[-8px] after:w-[1px] after:h-[8px] after:bg-gray-300 after:transform after:translate-y-[-50%]">
              {product.totalReviewCount}개 후기
            </span>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={handleStoreClick}
        className="inline-flex items-center gap-1 py-1 px-2 text-2xs font-bold text-gray-700 bg-gray-50 rounded-full max-w-full"
      >
        {/* 가게 이름은 storeName(전에는 상품정보고시의 "제조사" 칸을 보여 줘, 제조사에 상호를 적거나 비운 가게는
            다른 이름·빈칸으로 보였다 — 12-23 검토). 길면 칸 끝에서 줄인다 */}
        <span className="min-w-0 truncate">
          {formatAddress(product.pickupAddress)} · {product.storeName}
        </span>
        <Icon name="arrow" width={16} height={16} className="shrink-0 text-gray-700 rotate-90" />
      </button>
    </div>
  );
}
