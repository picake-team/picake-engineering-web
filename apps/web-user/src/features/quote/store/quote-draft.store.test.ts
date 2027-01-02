import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => undefined } });

const { EMPTY_QUOTE_DRAFT, migrateQuoteDraft } =
  await import("@/apps/web-user/features/quote/store/quote-draft.store");

const good = { id: "good", dataUrl: `data:image/jpeg;base64,${"A".repeat(5000)}` };
const design = { id: "design", dataUrl: "/images/designs/a-s.webp", designId: "a" };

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
