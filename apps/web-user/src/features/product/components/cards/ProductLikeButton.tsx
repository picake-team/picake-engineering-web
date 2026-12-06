"use client";

import { useState } from "react";
import { Icon } from "@/apps/web-user/common/components/icons";
import { LikePop } from "@/apps/web-user/common/components/motion/LikePop";
import { cn } from "@/apps/web-user/common/lib/utils";
import { useAuthStore } from "@/apps/web-user/common/store/auth.store";
import { useLoginSheetStore } from "@/apps/web-user/common/store/login-sheet.store";
import { useAddProductLike } from "@/apps/web-user/features/like/hooks/mutations/useAddProductLike";
import { useRemoveProductLike } from "@/apps/web-user/features/like/hooks/mutations/useRemoveProductLike";
import type { Product } from "@/apps/web-user/features/product/types/product.type";

/**
 * 상품 사진 위 저장(하트). 누르자마자 바꾸고 서버 저장이 실패하면 되돌린다. 로그인 전이면 로그인 창.
 * 카드 전체가 상품으로 가는 링크라 누름이 카드로 번지지 않게 막는다. 자리·크기는 `className`으로(사진 위 absolute).
 */
export function ProductLikeButton({
  product,
  iconSize,
  className,
}: {
  product: Pick<Product, "id" | "isLiked">;
  iconSize: number;
  className?: string;
}) {
  const [isLiked, setIsLiked] = useState(product.isLiked ?? false);
  const { mutate: addLike, isPending: isAddingLike } = useAddProductLike();
  const { mutate: removeLike, isPending: isRemovingLike } = useRemoveProductLike();
  const isLikeLoading = isAddingLike || isRemovingLike;
  const { isAuthenticated } = useAuthStore();
  const openLoginSheet = useLoginSheetStore((s) => s.openLoginSheet);

  const handleLikeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      openLoginSheet("like_button");
      return;
    }
    if (isLikeLoading) return;
    setIsLiked(!isLiked);
    if (isLiked) {
      removeLike(product.id, { onError: () => setIsLiked(true) });
    } else {
      addLike(product.id, { onError: () => setIsLiked(false) });
    }
  };

  return (
    <button
      type="button"
      onClick={handleLikeClick}
      disabled={isLikeLoading}
      aria-label={isLiked ? "저장 취소" : "저장"}
      aria-pressed={isLiked}
      className={cn("absolute", className, isLikeLoading && "opacity-50")}
    >
      <LikePop liked={isLiked}>
        <Icon
          name={isLiked ? "favoriteShadowFilled" : "favoriteShadow"}
          width={iconSize}
          height={iconSize}
          className={isLiked ? "text-primary" : "text-white"}
        />
      </LikePop>
    </button>
  );
}
