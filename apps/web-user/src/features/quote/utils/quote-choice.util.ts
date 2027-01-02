import { cutText } from "@/apps/web-user/common/utils/cut-text.util";
import { VisibleStatus, type Product } from "@/apps/web-user/features/product/types/product.type";
import type { CakeSizeOption } from "@/apps/web-user/features/product/types/product.type";
import { sizeOptionLabel } from "@/apps/web-user/features/product/utils/cake-size.util";
import { findNamed } from "@/apps/web-user/features/product/utils/find-named.util";
import { formatProductPrice } from "@/apps/web-user/features/product/utils/product-price.util";
import {
  QUOTE_LIMITS,
  QUOTE_SIZE_OPTIONS,
} from "@/apps/web-user/features/quote/constants/quote.constant";
import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";
import type { CreateQuoteRequestBody } from "@/apps/web-user/features/quote/types/quote.type";
import {
  budgetFor,
  budgetOptions,
  type QuoteBudget,
} from "@/apps/web-user/features/quote/utils/quote-budget.util";
import { quoteProductId } from "@/apps/web-user/features/quote/utils/quote-draft.util";

type PickedChoice = Pick<
  QuoteDraft,
  "size" | "productSizeId" | "sizeText" | "budgetMin" | "budgetMax"
>;
/** 크기·예산을 정하는 데 보는 칸 */
type ChoiceDraft = PickedChoice & Parameters<typeof quoteProductId>[0];

/** 고른 크기: 정해 둔 여섯 칸 · 그 상품에 사장님이 적은 크기 · "다른 크기"에 직접 적은 글 */
export type QuoteSizePick =
  | { kind: "preset"; option: (typeof QUOTE_SIZE_OPTIONS)[number] }
  | { kind: "product"; option: CakeSizeOption }
  | { kind: "other"; text: string };

export interface QuoteChoice {
  /** 손님에게 보이는 그 상품의 크기. 비어 있으면(상품 없이 연 요청서, 크기를 안 적은 예전 상품) 정해 둔 여섯 칸을 보인다 */
  productSizes: CakeSizeOption[];
  size: QuoteSizePick | null;
  /** 크기를 다 골랐는지("다른 크기"는 글까지 적어야) */
  sizeDone: boolean;
  budgets: QuoteBudget[];
  budget: QuoteBudget | null;
  /** 상품에서 연 요청은 값이 이미 보여 예산을 안 골라도 된다 */
  budgetOptional: boolean;
  /** 크기·예산 단계를 넘어가도 되는지 */
  ready: boolean;
}

const visibleSizes = (product: Product | null) =>
  (product?.cakeSizeOptions ?? []).filter((o) => o.visible === VisibleStatus.ENABLE);

function pickSize(draft: PickedChoice, productSizes: CakeSizeOption[]): QuoteSizePick | null {
  if (productSizes.length === 0) {
    const option = QUOTE_SIZE_OPTIONS.find((o) => o.value === draft.size);
    return option ? { kind: "preset", option } : null;
  }
  if (typeof draft.sizeText === "string") return { kind: "other", text: draft.sizeText };
  // 크기가 하나뿐인 상품은 그것을 골라 둔 것으로 본다
  const option =
    productSizes.find((o) => o.id === draft.productSizeId) ??
    (productSizes.length === 1 ? productSizes[0] : undefined);
  return option ? { kind: "product", option } : null;
}

/** 그 크기의 값(판매가 + 크기 추가금) "40,000원~" */
export function productSizePrice(product: Product, size: CakeSizeOption): string {
  return formatProductPrice({ ...product, salePrice: product.salePrice + size.price });
}

/**
 * 요청서의 크기·예산. 고르는 화면·확인 화면·보내기가 모두 이것을 본다 — 상품이 바뀌었거나 사장님이 크기·값을 고쳐
 * 지금 칸에 없는 값이 기기에 남아 있으면 안 고른 것이다.
 */
export function quoteChoice(draft: ChoiceDraft, product: Product | null): QuoteChoice {
  const productSizes = visibleSizes(product);
  const size = pickSize(draft, productSizes);
  const extra = size?.kind === "product" ? size.option.price : 0;
  const budgets = budgetOptions(product ? product.salePrice + extra : null);
  const budget =
    budgets.find((b) => b.min === draft.budgetMin && b.max === draft.budgetMax) ?? null;
  const budgetOptional = !!quoteProductId(draft);
  const sizeDone = size?.kind === "other" ? !!size.text.trim() : !!size;
  return {
    productSizes,
    size,
    sizeDone,
    budgets,
    budget,
    budgetOptional,
    ready: sizeDone && (budgetOptional || !!budget),
  };
}

/**
 * 말로 한 크기("1호", 그 밖의 글)·예산을 화면의 칸으로 바꾼다(AI가 채운 주소, 기획 I-110).
 * 상품이 있으면 그 상품의 크기에서 찾고, 없는 크기면 "다른 크기"에 적는다. 상품이 없으면 정해 둔 칸에 있을 때만 고른다
 */
export function choiceFor(
  wish: { size: string; budget: QuoteBudget | null },
  product: Product | null,
): PickedChoice {
  const productSizes = visibleSizes(product);
  const picked: PickedChoice = {
    size: null,
    productSizeId: null,
    sizeText: null,
    budgetMin: null,
    budgetMax: null,
  };
  let price = product?.salePrice ?? null;
  if (productSizes.length === 0) {
    picked.size =
      QUOTE_SIZE_OPTIONS.find((o) => o.value === wish.size.toUpperCase() || o.label === wish.size)
        ?.value ?? null;
  } else {
    const option = wish.size
      ? findNamed(productSizes, wish.size, sizeOptionLabel)
      : productSizes.length === 1
        ? productSizes[0]
        : undefined;
    if (option) {
      picked.productSizeId = option.id;
      price = (price ?? 0) + option.price;
    } else if (wish.size) picked.sizeText = cutText(wish.size, QUOTE_LIMITS.SIZE_TEXT_MAX);
  }
  const budget = wish.budget && budgetFor(budgetOptions(price), wish.budget);
  return { ...picked, budgetMin: budget?.min ?? null, budgetMax: budget?.max ?? null };
}

/** 확인 화면의 크기 줄: "1호" · "1호 · 40,000원~" · "다른 크기 · 3호, 15명쯤 먹어요" */
export function quoteSizeText(size: QuoteSizePick, product: Product | null): string {
  if (size.kind === "preset") return size.option.label;
  if (size.kind === "other") return `다른 크기 · ${size.text.trim()}`;
  const label = sizeOptionLabel(size.option);
  return product ? `${label} · ${productSizePrice(product, size.option)}` : label;
}

/** 서버로 보내는 크기·예산 칸 */
export function quoteChoiceBody({
  size,
  budget,
}: QuoteChoice): Pick<
  CreateQuoteRequestBody,
  "size" | "productSizeId" | "sizeText" | "budgetMin" | "budgetMax"
> {
  return {
    size: size?.kind === "preset" ? size.option.value : undefined,
    productSizeId: size?.kind === "product" ? size.option.id : undefined,
    // 사파리는 한글을 조합하는 동안 칸의 글자 수 제한을 한 글자 넘긴다
    sizeText:
      size?.kind === "other" ? size.text.trim().slice(0, QUOTE_LIMITS.SIZE_TEXT_MAX) : undefined,
    budgetMin: budget?.min ?? undefined,
    budgetMax: budget?.max ?? undefined,
  };
}
