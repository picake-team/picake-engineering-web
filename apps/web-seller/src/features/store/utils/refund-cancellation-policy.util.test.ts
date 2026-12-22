import { describe, expect, it } from "vitest";
import {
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
