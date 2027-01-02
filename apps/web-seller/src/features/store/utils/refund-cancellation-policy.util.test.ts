import { describe, expect, it } from "vitest";
import {
  applyRefundPreset,
  createInitialRefundCancellationPolicy,
  isRefundPresetText,
  matchRefundPreset,
  normalizeRefundPolicyFromApi,
  REFUND_CUSTOM,
  REFUND_PRESETS,
  REFUND_TEXT_MAX,
  refundChoiceOf,
  refundPolicyForSave,
  refundPolicyToText,
  validateRefundCancellationPolicy,
} from "./refund-cancellation-policy.util";
import { storeFormToUpdateRequest } from "./store-form.mapper";
import type { StoreForm } from "@/apps/web-seller/features/store/types/store.ui";

/** 2027-01-02 전에 줄마다 적어 둔 규정(카드와 다름) */
const OWN_RULES = {
  rules: [
    { daysBeforePickup: 5, refundDescription: "제작 시작 전이면 전액 환불" },
    { daysBeforePickup: 0, refundDescription: "당일 취소는 환불이 어려워요" },
  ],
};

describe("환불 규정 저장", () => {
  it("줄마다 적어 둔 규정은 글 칸을 고치지 않으면 그대로 보낸다 — 다른 칸만 저장해도 손님이 보던 표가 바뀌지 않게", () => {
    const loaded = normalizeRefundPolicyFromApi(OWN_RULES);
    expect(refundPolicyForSave(loaded)).toEqual(OWN_RULES);
    expect("text" in refundPolicyForSave(loaded)).toBe(false);
  });

  it("직접 적은 글은 앞뒤 빈칸만 지우고 줄바꿈은 그대로 보낸다", () => {
    expect(refundPolicyForSave({ rules: [], text: "  7일 전 전액\n\n그 뒤는 50% \n" })).toEqual({
      rules: [],
      text: "7일 전 전액\n\n그 뒤는 50%",
    });
  });

  it("카드는 줄로 보낸다(글 칸 없이)", () => {
    for (const { value, rules } of REFUND_PRESETS) {
      expect(refundPolicyForSave(applyRefundPreset(value)!)).toEqual({ rules });
    }
  });

  it("스토어 수정 저장 요청도 같다", () => {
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
    expect(
      storeFormToUpdateRequest({
        ...form,
        refundCancellationPolicy: { rules: [], text: " 전액 환불 " },
      }).refundCancellationPolicy,
    ).toEqual({ rules: [], text: "전액 환불" });
  });
});

describe("서버에서 받은 규정", () => {
  it("글로 적은 규정은 글로, 줄로 정한 규정은 줄로", () => {
    expect(normalizeRefundPolicyFromApi({ rules: [], text: "전액 환불" })).toEqual({
      rules: [],
      text: "전액 환불",
    });
    expect(normalizeRefundPolicyFromApi(OWN_RULES)).toEqual(OWN_RULES);
  });

  it("비었거나 모르는 값이면 아직 안 고른 것", () => {
    const blank = createInitialRefundCancellationPolicy();
    for (const raw of [null, undefined, {}, { rules: [] }, { rules: [], text: " " }]) {
      expect(normalizeRefundPolicyFromApi(raw)).toEqual(blank);
    }
  });
});

describe("자주 쓰는 환불 규정", () => {
  it("고르면 그대로 저장할 수 있고, 고른 카드가 표시된다", () => {
    for (const { value } of REFUND_PRESETS) {
      const policy = applyRefundPreset(value)!;
      expect(validateRefundCancellationPolicy(policy)).toBeNull();
      expect(refundChoiceOf(policy)).toBe(value);
    }
  });

  it("한 글자라도 다르면 카드가 아니고, 원본은 바뀌지 않는다", () => {
    const policy = applyRefundPreset("week")!;
    policy.rules[0].daysBeforePickup = 10;
    expect(matchRefundPreset(policy)).toBe("");
    expect(refundChoiceOf(policy)).toBe(REFUND_CUSTOM);
    expect(applyRefundPreset("week")!.rules[0].daysBeforePickup).toBe(7);
  });

  it("주문제작이라는 이유만으로 막는 글은 쓰지 않는다(공정위 지침 2026-12-31)", () => {
    const text = REFUND_PRESETS.flatMap((p) => p.rules.map((r) => r.refundDescription)).join(" ");
    expect(text).not.toMatch(/주문\s?제작|불가/);
  });

  it("카드에 적힌 글과 저장되는 줄의 날짜가 같다", () => {
    for (const { label, lines, rules } of REFUND_PRESETS) {
      expect(label).toContain(`${rules[0].daysBeforePickup}일 전까지`);
      expect(lines[0]).toContain(`${rules[1].daysBeforePickup}일 전까지 50%`);
      expect(lines[1]).toContain(`${rules[2].daysBeforePickup}일 전부터`);
    }
  });
});

describe("refundChoiceOf — 고른 카드", () => {
  it("아무것도 안 정한 처음 상태만 고른 것이 없다", () => {
    expect(refundChoiceOf(createInitialRefundCancellationPolicy())).toBe("");
    expect(refundChoiceOf({ rules: [] })).toBe("");
    expect(refundChoiceOf(OWN_RULES)).toBe(REFUND_CUSTOM);
  });

  it("글을 모두 지워도 글 칸은 그대로 열려 있다", () => {
    expect(refundChoiceOf({ rules: [], text: "" })).toBe(REFUND_CUSTOM);
  });
});

describe("refundPolicyToText — 글 칸에 채우는 글", () => {
  it("카드는 날짜를 넣어 이어 읽히는 글로 채운다", () => {
    expect(refundPolicyToText(applyRefundPreset("week")!)).toBe(
      "픽업 7일 전까지 취소하면 전액 환불\n픽업 4일 전까지 취소하면 50% 환불\n픽업 3일 전부터는 재료를 준비해 환불이 어려워요",
    );
  });

  it("줄마다 적어 둔 규정은 손님 표와 같은 날짜 이름을 앞에 붙인다", () => {
    expect(refundPolicyToText(OWN_RULES)).toBe(
      "픽업 5일 전: 제작 시작 전이면 전액 환불\n픽업 당일: 당일 취소는 환불이 어려워요",
    );
    expect(
      refundPolicyToText({
        rules: [{ daysBeforePickup: 0, refundDescription: "이날부터는 환불이 어려워요" }],
      }),
    ).toBe("픽업 당일부터는 환불이 어려워요");
  });

  it("아직 안 정했으면 빈 칸", () => {
    expect(refundPolicyToText(createInitialRefundCancellationPolicy())).toBe("");
  });

  it("카드에서 채운 글을 그대로 뒀는지, 고쳤는지 가른다", () => {
    const text = refundPolicyToText(applyRefundPreset("short")!);
    expect(isRefundPresetText(text)).toBe(true);
    expect(isRefundPresetText(text.replace("3일", "5일"))).toBe(false);
    expect(isRefundPresetText("")).toBe(false);
  });
});

describe("validateRefundCancellationPolicy — 고칠 곳", () => {
  it("아무것도 안 골랐으면 고르라고, 글 칸이 비었으면 적으라고 알린다", () => {
    expect(validateRefundCancellationPolicy(createInitialRefundCancellationPolicy())).toBe(
      "환불 규정을 하나 골라 주세요",
    );
    expect(validateRefundCancellationPolicy({ rules: [], text: " \n" })).toBe(
      "환불 규정을 적어 주세요",
    );
  });

  it("글은 1,000자까지(보낼 때처럼 앞뒤 빈칸은 세지 않는다)", () => {
    const max = "가".repeat(REFUND_TEXT_MAX);
    expect(validateRefundCancellationPolicy({ rules: [], text: `${max}  ` })).toBeNull();
    expect(validateRefundCancellationPolicy({ rules: [], text: `${max}가` })).toBe(
      "1,000자까지 적을 수 있어요",
    );
  });

  it("줄마다 적어 둔 규정은 길어도 고치지 않으면 막지 않는다", () => {
    const rules = Array.from({ length: 4 }, (_, i) => ({
      daysBeforePickup: 4 - i,
      refundDescription: "가".repeat(400),
    }));
    expect(refundPolicyToText({ rules }).length).toBeGreaterThan(REFUND_TEXT_MAX);
    expect(validateRefundCancellationPolicy({ rules })).toBeNull();
  });
});
