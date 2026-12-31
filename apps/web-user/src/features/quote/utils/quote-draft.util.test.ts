import { describe, expect, it, vi } from "vitest";
import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";

vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => undefined } });

const { EMPTY_QUOTE_DRAFT } =
  await import("@/apps/web-user/features/quote/store/quote-draft.store");
const { draftHeadline, isDraftResumable } =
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
