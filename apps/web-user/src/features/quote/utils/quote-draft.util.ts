import type { QuoteTargetProps } from "@/apps/web-user/common/types/analytics.type";
import {
  applyDesignFill,
  buildDesignFill,
} from "@/apps/web-user/features/design/utils/design-fill.util";
import { getDesign } from "@/apps/web-user/features/design/utils/design.util";
import { QUOTE_DEFAULT_DISTANCE } from "@/apps/web-user/features/quote/constants/quote.constant";
import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";
import { formatPickupDate } from "@/apps/web-user/features/quote/utils/quote-time.util";

export const EMPTY_QUOTE_DRAFT: QuoteDraft = {
  entry: null,
  pickupDate: null,
  hourFrom: null,
  hourTo: null,
  onlyDesignatedStores: false,
  area: null,
  distance: QUOTE_DEFAULT_DISTANCE,
  stores: [],
  photos: [],
  description: "",
  requestNote: "",
  size: null,
  productSizeId: null,
  sizeText: null,
  budgetMin: null,
  budgetMax: null,
};

/** 사진들로 칸을 채운 결과(손님이 고친 칸은 그대로) */
export function withAutoFill(draft: QuoteDraft): QuoteDraft {
  const next = buildDesignFill(
    draft.photos.map((p) => ({
      design: p.designId ? getDesign(p.designId) : (p.read ?? null),
      parts: p.parts ?? ["ALL"],
    })),
  );
  const { patch, auto } = applyDesignFill(draft, draft.autoFill, next);
  return { ...draft, ...patch, autoFill: auto };
}

/** 채워 온 값으로 새 요청서를 시작한다(디자인 사진이 있으면 설명까지) */
export const newQuoteDraft = (init?: Partial<QuoteDraft>): QuoteDraft =>
  withAutoFill({ ...EMPTY_QUOTE_DRAFT, ...init });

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
