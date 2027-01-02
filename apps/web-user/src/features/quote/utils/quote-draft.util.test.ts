import { describe, expect, it, vi } from "vitest";
import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";

vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => undefined } });

const { EMPTY_QUOTE_DRAFT } =
  await import("@/apps/web-user/features/quote/store/quote-draft.store");
const { draftHeadline, isDraftResumable, quoteProductId, quoteTargetProps } =
  await import("@/apps/web-user/features/quote/utils/quote-draft.util");

const NOW = new Date("2026-12-31T21:00:00+09:00");
const HOUR = 3_600_000;
const area = {
  name: "연남동",
  fullName: "서울 마포구 연남동",
  sido: "서울",
  latitude: 37.56,
  longitude: 126.92,
};
const state = (draft: Partial<QuoteDraft>, over: object = {}) => ({
  draft: { ...EMPTY_QUOTE_DRAFT, ...draft },
  started: true,
  touchedAt: NOW.getTime() - HOUR,
  ...over,
});

describe("isDraftResumable — 홈에 이어 쓰기를 보일 요청서", () => {
  it("고른 것이 있으면 보인다(사진만 골랐어도)", () => {
    expect(isDraftResumable(state({ pickupDate: "2027-01-10" }), NOW)).toBe(true);
    const photos = [{ id: "d", dataUrl: "/images/designs/a-s.webp", designId: "a" }];
    expect(isDraftResumable(state({ photos }), NOW)).toBe(true);
    expect(isDraftResumable(state({ productSizeId: "s1" }), NOW)).toBe(true);
    expect(isDraftResumable(state({ budgetMax: 50_000 }), NOW)).toBe(true);
  });

  it("비었거나 보낸 뒤 비워졌으면 보이지 않는다", () => {
    expect(isDraftResumable(state({}), NOW)).toBe(false);
    expect(isDraftResumable(state({ area }, { started: false }), NOW)).toBe(false);
  });

  it("오늘(한국 날짜) 픽업까지는 보이고, 지나면 보이지 않는다", () => {
    expect(isDraftResumable(state({ pickupDate: "2026-12-31" }), NOW)).toBe(true);
    expect(isDraftResumable(state({ pickupDate: "2026-12-30" }), NOW)).toBe(false);
  });

  it("고친 지 7일이 지났거나 언제 고쳤는지 모르면(예전 요청서) 보이지 않는다", () => {
    const at = (hours: number) => ({ touchedAt: NOW.getTime() - hours * HOUR });
    expect(isDraftResumable(state({ area }, at(24 * 7)), NOW)).toBe(true);
    expect(isDraftResumable(state({ area }, at(24 * 7 + 1)), NOW)).toBe(false);
    expect(isDraftResumable(state({ area }, { touchedAt: null }), NOW)).toBe(false);
  });
});

describe("draftHeadline", () => {
  it("고른 날짜와 동네를 잇고, 없으면 빈 글", () => {
    const d = (over: Partial<QuoteDraft>) => draftHeadline({ ...EMPTY_QUOTE_DRAFT, ...over });
    expect(d({ pickupDate: "2027-01-15", area })).toBe("1월 15일(금) 픽업 · 연남동");
    expect(d({ area })).toBe("연남동");
    expect(d({})).toBe("");
  });
});

describe("견적 기록에 붙이는 가게·상품", () => {
  const draft = (over: Partial<QuoteDraft>): QuoteDraft => ({ ...EMPTY_QUOTE_DRAFT, ...over });
  const store = (id: string) => ({
    key: `store:${id}`,
    storeId: id,
    name: "마음샘플케이크",
    address: "서울 마포구 연남동 1",
    isPicakeStore: true,
  });
  const place = { key: "place:9", kakaoPlaceId: "9", name: "입점 전 가게", isPicakeStore: false };

  it("입점 가게 번호만 쉼표로 붙이고 이름·주소·입점 전 가게는 넣지 않는다", () => {
    const target = quoteTargetProps(draft({ stores: [store("s1"), place, store("s2")] }));
    expect(target).toEqual({ store_ids: "s1,s2", product_id: undefined });
  });

  it("가게를 고르지 않았거나 입점 전 가게뿐이면 비운다", () => {
    expect(quoteTargetProps(draft({})).store_ids).toBeUndefined();
    expect(quoteTargetProps(draft({ stores: [place] })).store_ids).toBeUndefined();
  });

  it("상품은 그 상품의 가게 하나에만 물을 때만 붙인다(서버가 받는 조건과 같다)", () => {
    const only = { productId: "p1", onlyDesignatedStores: true, stores: [store("s1")] };
    expect(quoteProductId(draft(only))).toBe("p1");
    expect(quoteTargetProps(draft(only))).toEqual({ store_ids: "s1", product_id: "p1" });
    expect(quoteProductId(draft({ ...only, onlyDesignatedStores: false }))).toBeUndefined();
    expect(quoteProductId(draft({ ...only, stores: [store("s1"), store("s2")] }))).toBeUndefined();
    expect(quoteProductId(draft({ ...only, productId: null }))).toBeUndefined();
  });
});
