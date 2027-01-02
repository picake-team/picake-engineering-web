import type { QuoteTargetProps } from "@/apps/web-user/common/types/analytics.type";
import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";
import { formatPickupDate } from "@/apps/web-user/features/quote/utils/quote-time.util";

/** 손님이 고르거나 적은 것이 하나라도 있는지 */
export function hasDraftContent(d: QuoteDraft): boolean {
  const picked = d.size || d.productSizeId || d.sizeText || d.budgetMin || d.budgetMax;
  return Boolean(d.pickupDate || d.area || d.photos.length || d.description.trim() || picked);
}

/** 상품 화면에서 연 요청의 상품(기획 I-01). 서버는 "이 가게에만" 그 상품의 가게 하나일 때만 받는다 */
export function quoteProductId(
  d: Pick<QuoteDraft, "onlyDesignatedStores" | "stores" | "productId">,
): string | undefined {
  return (d.onlyDesignatedStores && d.stores.length === 1 && d.productId) || undefined;
}

/** 견적 이벤트에 붙이는 "어느 가게·상품에 묻는지". 입점 가게 번호만 */
export function quoteTargetProps(d: QuoteDraft): QuoteTargetProps {
  return {
    store_ids: d.stores.flatMap((s) => s.storeId ?? []).join(",") || undefined,
    product_id: quoteProductId(d),
  };
}

/** 어떤 요청서인지 알아볼 말: "11월 15일(일) 픽업 · 성수동2가". 아직 고르지 않았으면 빈 글 */
export function draftHeadline(d: QuoteDraft): string {
  return [d.pickupDate ? `${formatPickupDate(d.pickupDate)} 픽업` : null, d.area?.name ?? null]
    .filter(Boolean)
    .join(" · ");
}
