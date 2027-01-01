/**
 * 만든 상품에서 복사하기: 상품 하나를 고르면 사진·이름만 빼고 등록 화면에 채운다.
 * 스마트스토어·아임웹처럼 상품 복사는 흔한 기능인데 없어서, 비슷한 상품도 매번 처음부터 적어야 했다(2027-01-02).
 */
import { useMemo } from "react";
import { BottomSheet } from "@/apps/web-seller/common/ui/Sheet";
import { ListRowButton } from "@/apps/web-seller/common/ui/List";
import { EmptyState, LoadErrorState, Thumb } from "@/apps/web-seller/common/ui/Surface";
import { LoadMoreSentinel } from "@/apps/web-seller/common/ui/LoadMoreSentinel";
import { formatWon } from "@/apps/web-seller/common/utils/won.util";
import { useProductList } from "@/apps/web-seller/features/product/hooks/queries/useProductQuery";
import type { ProductResponseDto } from "@/apps/web-seller/features/product/types/product.dto";

export function ProductCopySheet({
  open,
  storeId,
  onPick,
  onClose,
}: {
  open: boolean;
  storeId: string;
  onPick: (product: ProductResponseDto) => void;
  onClose: () => void;
}) {
  const list = useProductList({ storeId, limit: 20 });
  const products = useMemo(() => list.data?.pages.flatMap((page) => page.data) ?? [], [list.data]);
  return (
    <BottomSheet open={open} onClose={onClose} showClose title="어느 상품을 복사할까요?">
      {list.isError && !list.data ? (
        <LoadErrorState onRetry={() => void list.refetch()} />
      ) : list.isLoading ? (
        <p className="py-6 text-center text-sub text-ink-600">불러오는 중…</p>
      ) : products.length === 0 ? (
        <EmptyState title="아직 만든 상품이 없어요" />
      ) : (
        <div className="flex flex-col">
          {products.map((product, i) => (
            <ListRowButton
              key={product.id}
              leading={<Thumb src={product.images?.[0]} size={48} />}
              title={<span className="line-clamp-2 leading-snug">{product.name}</span>}
              description={formatWon(product.salePrice)}
              divider={i < products.length - 1}
              onClick={() => {
                onPick(product);
                onClose();
              }}
            />
          ))}
          <LoadMoreSentinel
            hasNext={Boolean(list.hasNextPage)}
            loading={list.isFetchingNextPage}
            failed={list.isFetchNextPageError}
            onLoad={() => void list.fetchNextPage()}
          />
        </div>
      )}
    </BottomSheet>
  );
}
