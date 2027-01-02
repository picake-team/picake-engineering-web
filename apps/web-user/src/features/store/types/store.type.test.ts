import { describe, expect, it } from "vitest";
import { refundPolicyText, visibleRefundRules } from "./store.type";

describe("visibleRefundRules", () => {
  it("내용을 적지 않은 줄은 뺀다(새 가게 기본값)", () => {
    expect(visibleRefundRules({ rules: [{ daysBeforePickup: 0, refundDescription: "" }] })).toEqual(
      [],
    );
    expect(
      visibleRefundRules({ rules: [{ daysBeforePickup: 0, refundDescription: "  " }] }),
    ).toEqual([]);
  });

  it("적은 줄은 순서대로 그대로 둔다", () => {
    const rules = [
      { daysBeforePickup: 3, refundDescription: "전액 환불" },
      { daysBeforePickup: 0, refundDescription: "" },
      { daysBeforePickup: 0, refundDescription: "환불 불가" },
    ];
    expect(visibleRefundRules({ rules })).toEqual([rules[0], rules[2]]);
  });

  it("규정이 없으면 빈 목록", () => {
    expect(visibleRefundRules(undefined)).toEqual([]);
    expect(visibleRefundRules(null)).toEqual([]);
  });
});

describe("refundPolicyText — 직접 적은 규정", () => {
  it("적은 글을 줄바꿈까지 그대로 준다(앞뒤 빈칸만 뺀다)", () => {
    const text = "픽업 7일 전까지 전액 환불\n\n그 뒤로는 환불이 어려워요";
    expect(refundPolicyText({ rules: [], text })).toBe(text);
    expect(refundPolicyText({ rules: [], text: `\n${text}  ` })).toBe(text);
  });

  it("날짜마다 정한 규정·빈 글·없는 규정은 빈 글자", () => {
    const rules = [{ daysBeforePickup: 3, refundDescription: "전액 환불" }];
    expect(refundPolicyText({ rules })).toBe("");
    expect(refundPolicyText({ rules, text: "  " })).toBe("");
    expect(refundPolicyText(undefined)).toBe("");
    expect(refundPolicyText(null)).toBe("");
  });
});
