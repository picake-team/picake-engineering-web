import { describe, expect, it } from "vitest";
import {
  applyRefundPreset,
  findRefundRuleProblem,
  matchRefundPreset,
  REFUND_PRESETS,
  trimRefundPolicyForSave,
  validateRefundCancellationPolicy,
} from "./refund-cancellation-policy.util";
import { storeFormToUpdateRequest } from "./store-form.mapper";
import type { StoreForm } from "@/apps/web-seller/features/store/types/store.ui";

describe("환불 규정 저장", () => {
  it("검사를 통과한 조건은 보낼 때도 서버 한도(원문 500자) 안이다 — 끝 공백을 지워 보낸다(12-23)", () => {
    const policy = {
      rules: [{ daysBeforePickup: 3, refundDescription: `${"가".repeat(497)}    ` }],
    };
    expect(validateRefundCancellationPolicy(policy)).toBeNull();
    const sent = trimRefundPolicyForSave(policy);
    expect(sent.rules[0].refundDescription.length).toBeLessThanOrEqual(500);
    expect(sent.rules[0]).toEqual({ daysBeforePickup: 3, refundDescription: "가".repeat(497) });
  });

  it("스토어 수정 저장 요청도 조건 글을 다듬어 보낸다", () => {
    const form = {
      name: "달콤 케이크",
      description: "",
      phoneNumber: "0212345678",
      logoImageUrl: "",
      bankAccountNumber: "110123456789",
      bankName: "SHINHAN",
      accountHolderName: "김사장",
      address: "서울 양천구 신월동 1",
      roadAddress: "서울 양천구 신월로 1",
      detailAddress: "1층",
      zonecode: "08000",
      latitude: 37.5,
      longitude: 126.8,
      refundCancellationPolicy: {
        rules: [{ daysBeforePickup: 1, refundDescription: "  전액 환불  " }],
      },
    } as unknown as StoreForm;
    expect(storeFormToUpdateRequest(form).refundCancellationPolicy).toEqual({
      rules: [{ daysBeforePickup: 1, refundDescription: "전액 환불" }],
    });
  });
});

describe("자주 쓰는 환불 규정", () => {
  it("고르면 그대로 저장할 수 있고, 고른 칩이 표시된다", () => {
    for (const { value } of REFUND_PRESETS) {
      const policy = applyRefundPreset(value)!;
      expect(findRefundRuleProblem(policy)).toBeNull();
      expect(matchRefundPreset(policy)).toBe(value);
    }
  });

  it("한 글자라도 고치면 표시가 꺼지고, 원본은 바뀌지 않는다", () => {
    const policy = applyRefundPreset("week")!;
    policy.rules[0].daysBeforePickup = 10;
    expect(matchRefundPreset(policy)).toBe("");
    expect(applyRefundPreset("week")!.rules[0].daysBeforePickup).toBe(7);
  });

  it("주문제작이라는 이유만으로 막는 글은 쓰지 않는다(공정위 지침 2026-12-31)", () => {
    const text = REFUND_PRESETS.flatMap((p) => p.rules.map((r) => r.refundDescription)).join(" ");
    expect(text).not.toMatch(/주문\s?제작|불가/);
  });
});

describe("findRefundRuleProblem — 고칠 칸", () => {
  it("몇 번째 줄의 어느 칸인지 알려 준다", () => {
    const filled = { daysBeforePickup: 3, refundDescription: "전액 환불" };
    expect(
      findRefundRuleProblem({ rules: [filled, { daysBeforePickup: 1, refundDescription: " " }] }),
    ).toMatchObject({ index: 1, field: "description" });
    expect(findRefundRuleProblem({ rules: [{ ...filled, daysBeforePickup: NaN }] })).toMatchObject({
      index: 0,
      field: "days",
    });
  });
});
