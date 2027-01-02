import { describe, expect, it, vi } from "vitest";
import type { Product } from "@/apps/web-user/features/product/types/product.type";
import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";

vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => undefined } });

const { EMPTY_QUOTE_DRAFT } =
  await import("@/apps/web-user/features/quote/store/quote-draft.store");
const { quoteChoice, quoteChoiceBody, quoteSizeText } =
  await import("@/apps/web-user/features/quote/utils/quote-choice.util");
const { budgetText } = await import("@/apps/web-user/features/quote/utils/quote-budget.util");

const size = (id: string, displayName: string, price: number, over: object = {}) => ({
  id,
  displayName,
  price,
  visible: "ENABLE",
  description: "",
  lengthCm: 15,
  ...over,
});
const product = (sizes: object[], over: object = {}) =>
  ({
    id: "p1",
    name: "마음샘플케이크",
    salePrice: 25_000,
    orderMethod: "QUOTE",
    cakeSizeOptions: sizes,
    ...over,
  }) as unknown as Product;

const LETTERING = product([
  size("a", "도시락", 0),
  size("b", "1호", 15_000),
  size("c", "3호", 60_000, { topDisplayName: "1호" }),
  size("d", "2호", 30_000, { visible: "DISABLE" }),
]);
const ONE_SIZE = product([size("x", "3호", 0)], { salePrice: 180_000 });
const NO_SIZE = product([], { salePrice: 60_000 });

const draft = (over: Partial<QuoteDraft> = {}): QuoteDraft => ({ ...EMPTY_QUOTE_DRAFT, ...over });
/** 상품 화면에서 연 요청서 */
const fromProduct = (over: Partial<QuoteDraft> = {}) =>
  draft({
    productId: "p1",
    onlyDesignatedStores: true,
    stores: [{ key: "store:s1", storeId: "s1", name: "가게", isPicakeStore: true }],
    ...over,
  });
const BUDGET = { budgetMin: 30_000, budgetMax: 50_000 };

describe("상품 없이 연 요청서", () => {
  it("정해 둔 여섯 칸과 예산을 모두 골라야 넘어간다", () => {
    expect(quoteChoice(draft(), null)).toMatchObject({
      productSizes: [],
      size: null,
      budget: null,
      budgetOptional: false,
      ready: false,
    });
    expect(quoteChoice(draft({ size: "NO1" }), null).ready).toBe(false);
    expect(quoteChoice(draft(BUDGET), null).ready).toBe(false);
    const done = quoteChoice(draft({ size: "LARGER", ...BUDGET }), null);
    expect(done.ready).toBe(true);
    expect(quoteSizeText(done.size!, null)).toBe("더 크게");
    expect(quoteChoiceBody(done)).toEqual({ size: "LARGER", ...BUDGET });
  });

  it("칸에 없는 예산이 기기에 남아 있으면 안 고른 것으로 본다", () => {
    const old = draft({ size: "NO1", budgetMin: 200_000, budgetMax: 250_000 });
    expect(quoteChoice(old, null)).toMatchObject({ budget: null, ready: false });
  });
});

describe("상품에서 연 요청서", () => {
  it("사장님이 적은 보이는 크기만 나오고, 크기를 고르면 예산이 그 값에서 시작한다", () => {
    const none = quoteChoice(fromProduct(), LETTERING);
    expect(none.productSizes.map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(none).toMatchObject({ size: null, ready: false, budgetOptional: true });
    expect(budgetText(none.budgets[0])).toBe("3만원까지");

    const picked = quoteChoice(fromProduct({ productSizeId: "b" }), LETTERING);
    expect(picked.ready).toBe(true);
    expect(budgetText(picked.budgets[0])).toBe("5만원까지");
    expect(quoteSizeText(picked.size!, LETTERING)).toBe("1호 · 40,000원~");
    expect(quoteChoiceBody(picked)).toEqual({ productSizeId: "b" });

    const tier = quoteChoice(fromProduct({ productSizeId: "c" }), LETTERING);
    expect(quoteSizeText(tier.size!, LETTERING)).toBe("2단 (아래 3호 + 위 1호) · 85,000원~");
  });

  it("크기가 하나면 골라 둔 것으로, 그래도 다른 크기를 고를 수 있다", () => {
    const one = quoteChoice(fromProduct(), ONE_SIZE);
    expect(one.ready).toBe(true);
    expect(quoteChoiceBody(one)).toEqual({ productSizeId: "x" });
    expect(budgetText(one.budgets[0])).toBe("20만원까지");

    const empty = quoteChoice(fromProduct({ sizeText: "  " }), ONE_SIZE);
    expect(empty).toMatchObject({ size: { kind: "other" }, ready: false });
    const other = quoteChoice(
      fromProduct({ sizeText: " 3호, 15명쯤 먹어요 ", budgetMin: 200_000, budgetMax: 250_000 }),
      ONE_SIZE,
    );
    expect(other.ready).toBe(true);
    expect(quoteSizeText(other.size!, ONE_SIZE)).toBe("다른 크기 · 3호, 15명쯤 먹어요");
    expect(quoteChoiceBody(other)).toEqual({
      sizeText: "3호, 15명쯤 먹어요",
      budgetMin: 200_000,
      budgetMax: 250_000,
    });
    const long = quoteChoice(fromProduct({ sizeText: "가".repeat(51) }), ONE_SIZE);
    expect(quoteChoiceBody(long)).toEqual({ sizeText: "가".repeat(50) });
  });

  it("예산 첫 칸·마지막 칸은 한쪽만 보낸다", () => {
    const pick = (budget: Partial<QuoteDraft>) =>
      quoteChoiceBody(quoteChoice(fromProduct(budget), ONE_SIZE));
    expect(pick({ budgetMax: 200_000 })).toMatchObject({ budgetMax: 200_000 });
    expect(pick({ budgetMax: 200_000 }).budgetMin).toBeUndefined();
    expect(pick({ budgetMin: 500_000 })).toMatchObject({ budgetMin: 500_000 });
    expect(pick({ budgetMin: 500_000 }).budgetMax).toBeUndefined();
  });

  it("크기를 바꿔 지금 칸에 없는 예산이 되면 예산만 풀린다", () => {
    const low = { budgetMin: null, budgetMax: 30_000 };
    expect(quoteChoice(fromProduct({ productSizeId: "a", ...low }), LETTERING).budget).toEqual({
      min: null,
      max: 30_000,
    });
    const bigger = quoteChoice(fromProduct({ productSizeId: "b", ...low }), LETTERING);
    expect(bigger).toMatchObject({ budget: null, ready: true });
  });

  it("사장님이 지우거나 숨긴 크기·다른 상품의 크기는 안 고른 것으로 본다", () => {
    for (const productSizeId of ["d", "gone"]) {
      expect(quoteChoice(fromProduct({ productSizeId }), LETTERING)).toMatchObject({
        size: null,
        ready: false,
      });
    }
    // 여섯 칸에서 골라 둔 값(가게 화면에서 연 요청서에 상품을 더해 이어 쓴 것)도 상품 크기로 다시 고른다
    expect(quoteChoice(fromProduct({ size: "NO1" }), LETTERING).size).toBeNull();
  });

  it("크기를 안 적은 예전 상품·못 불러온 상품은 정해 둔 여섯 칸", () => {
    const old = quoteChoice(fromProduct({ size: "NO2" }), NO_SIZE);
    expect(old).toMatchObject({ productSizes: [], ready: true, budgetOptional: true });
    expect(budgetText(old.budgets[0])).toBe("7만원까지");
    expect(quoteChoiceBody(old)).toEqual({ size: "NO2" });
    const failed = quoteChoice(fromProduct({ size: "NO2" }), null);
    expect(failed.ready).toBe(true);
    expect(budgetText(failed.budgets[0])).toBe("3만원까지");
  });

  it("근처 가게에도 묻는 요청서면 상품이 있어도 예산을 골라야 한다", () => {
    const near = draft({ productId: "p1", size: "NO1" });
    expect(quoteChoice(near, null)).toMatchObject({ budgetOptional: false, ready: false });
  });
});
