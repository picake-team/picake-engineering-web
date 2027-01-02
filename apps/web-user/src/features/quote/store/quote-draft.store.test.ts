import { describe, expect, it, vi } from "vitest";
import { EMPTY_QUOTE_DRAFT } from "@/apps/web-user/features/quote/utils/quote-draft.util";

vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => undefined } });

const { migrateQuoteDraft, useQuoteDraftStore } =
  await import("@/apps/web-user/features/quote/store/quote-draft.store");

const good = { id: "good", dataUrl: `data:image/jpeg;base64,${"A".repeat(5000)}` };
const design = { id: "design", dataUrl: "/images/designs/a-s.webp", designId: "a" };

describe("isLinkFilled — AI가 채워 준 그대로인지", () => {
  const store = () => useQuoteDraftStore.getState();
  const fill = () => store().start({ description: "하트" }, { step: 5, isLinkFilled: true });

  it("화면이 채운 것(받을 동네 미리 채우기)은 손님이 고친 것으로 치지 않는다", () => {
    fill();
    expect(store()).toMatchObject({ step: 5, isLinkFilled: true });
    store().update({ distance: 5 }, false);
    store().setStep(6);
    expect(store().isLinkFilled).toBe(true);
  });

  it("손님이 글·사진을 고치거나 새로 시작하면 내려간다", () => {
    fill();
    store().update({ description: "하트 말고 별" });
    expect(store().isLinkFilled).toBe(false);
    fill();
    store().setPhotos([]);
    expect(store().isLinkFilled).toBe(false);
    fill();
    store().start();
    expect(store()).toMatchObject({ step: 1, isLinkFilled: false });
  });
});

describe("migrateQuoteDraft — 기기에 남은 옛 요청서", () => {
  it("0~2픽셀로 줄어 남은 사진만 빼고 나머지 내용은 그대로", () => {
    const old = {
      step: 4,
      started: true,
      draft: {
        ...EMPTY_QUOTE_DRAFT,
        description: "하트 케이크",
        photos: [{ id: "broken", dataUrl: "data:," }, good, design],
      },
    };
    const next = migrateQuoteDraft(old, 0) as typeof old;
    expect(next.draft.photos.map((p) => p.id)).toEqual(["good", "design"]);
    expect(next.draft.description).toBe("하트 케이크");
    expect(next.step).toBe(4);
  });

  it("예산 막대로 쓰던 요청서는 고른 값인지 몰라 예산만 비우고, 확인 화면이었으면 크기·예산부터(2027-01-02)", () => {
    const { productSizeId, sizeText, ...before } = EMPTY_QUOTE_DRAFT;
    const old = {
      step: 6,
      started: true,
      draft: {
        ...before,
        pickupDate: "2027-01-10",
        size: "NO1",
        photos: [good],
        budgetMin: 30_000,
        budgetMax: 50_000,
      },
    };
    expect(migrateQuoteDraft(old, 1)).toEqual({
      step: 5,
      started: true,
      draft: { ...old.draft, productSizeId, sizeText, budgetMin: null, budgetMax: null },
    });
    expect(migrateQuoteDraft({ ...old, step: 2 }, 1)).toMatchObject({ step: 2 });
  });

  it("이미 옮긴 요청서와 빈 값은 건드리지 않는다", () => {
    const now = { draft: { ...EMPTY_QUOTE_DRAFT, photos: [{ id: "x", dataUrl: "data:," }] } };
    expect(migrateQuoteDraft(now, 2)).toBe(now);
    expect(migrateQuoteDraft(null, 0)).toBeNull();
  });
});
