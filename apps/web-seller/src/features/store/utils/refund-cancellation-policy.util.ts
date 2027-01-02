import type {
  RefundCancellationPolicyDto,
  RefundRuleItemDto,
} from "@/apps/web-seller/features/store/types/store.dto";

/** 직접 적는 글의 최대 글자 수(서버 STORE_REFUND_POLICY_TEXT_MAX_LENGTH와 같게) */
export const REFUND_TEXT_MAX = 1000;

/** "직접 적기" 카드 */
export const REFUND_CUSTOM = "custom";

function emptyPolicy(): RefundCancellationPolicyDto {
  return { rules: [{ daysBeforePickup: 0, refundDescription: "" }] };
}

/** 스토어 등록·수정 폼 초기값 */
export function createInitialRefundCancellationPolicy(): RefundCancellationPolicyDto {
  return emptyPolicy();
}

function normalizeRuleItem(raw: unknown): RefundRuleItemDto | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as RefundRuleItemDto;
  const d = o.daysBeforePickup;
  if (typeof d !== "number" || !Number.isInteger(d) || d < 0 || d > 999) return null;
  return {
    daysBeforePickup: d,
    refundDescription: typeof o.refundDescription === "string" ? o.refundDescription : "",
  };
}

/** API 응답 → 폼용 (`text` · `rules` · 단일 필드 레거시) */
export function normalizeRefundPolicyFromApi(
  raw:
    | RefundCancellationPolicyDto
    | (Record<string, unknown> & { rules?: unknown })
    | undefined
    | null,
): RefundCancellationPolicyDto {
  if (!raw) return emptyPolicy();

  const asAny = raw as Record<string, unknown>;
  const text = typeof asAny.text === "string" ? asAny.text.trim() : "";
  if (text) return { rules: [], text };
  if (Array.isArray(asAny.rules) && asAny.rules.length > 0) {
    const rules: RefundRuleItemDto[] = [];
    for (const item of asAny.rules) {
      const r = normalizeRuleItem(item);
      if (!r) return emptyPolicy();
      rules.push(r);
    }
    if (rules.length > 30) return emptyPolicy();
    return { rules };
  }

  const d = asAny.daysBeforePickup;
  if (typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 999) {
    const refundDescription =
      typeof asAny.refundDescription === "string" ? asAny.refundDescription : "";
    return { rules: [{ daysBeforePickup: d, refundDescription }] };
  }

  return emptyPolicy();
}

/**
 * 자주 쓰는 규정(떡·크림 케이크 가게 15곳 규정을 모아 정함, 2027-01-01). 카드를 고르면 아래 세 줄로 저장된다.
 * 손님 화면에는 "픽업 7일 전 | 이날까지 취소하면 전액 환불"로 보인다.
 * "주문제작이라 환불 불가"는 쓰지 않는다: 공정위 지침(2026-12-31)이 그 이유만으로 막는 것을 하면 안 되는 예로 든다.
 * 이유는 재료 준비·제작 시작으로 적는다.
 */
export const REFUND_PRESETS: readonly {
  value: string;
  /** 카드 제목과 아래 두 줄 */
  label: string;
  lines: readonly string[];
  rules: readonly RefundRuleItemDto[];
}[] = [
  {
    value: "week",
    label: "7일 전까지 전액 환불",
    lines: ["4일 전까지 50% 환불", "3일 전부터는 재료를 준비해 환불이 어려워요"],
    rules: [
      { daysBeforePickup: 7, refundDescription: "이날까지 취소하면 전액 환불" },
      { daysBeforePickup: 4, refundDescription: "이날까지 취소하면 50% 환불" },
      { daysBeforePickup: 3, refundDescription: "이날부터는 재료를 준비해 환불이 어려워요" },
    ],
  },
  {
    value: "short",
    label: "3일 전까지 전액 환불",
    lines: ["2일 전까지 50% 환불", "1일 전부터는 제작을 시작해 환불이 어려워요"],
    rules: [
      { daysBeforePickup: 3, refundDescription: "이날까지 취소하면 전액 환불" },
      { daysBeforePickup: 2, refundDescription: "이날까지 취소하면 50% 환불" },
      { daysBeforePickup: 1, refundDescription: "이날부터는 제작을 시작해 환불이 어려워요" },
    ],
  },
];

/** 지금 규정이 자주 쓰는 규정 그대로인지(고른 카드 표시). 한 글자라도 고쳤으면 "" */
export function matchRefundPreset(policy: RefundCancellationPolicyDto): string {
  const same = REFUND_PRESETS.find(
    ({ rules }) =>
      rules.length === policy.rules.length &&
      rules.every(
        (rule, i) =>
          rule.daysBeforePickup === policy.rules[i].daysBeforePickup &&
          rule.refundDescription === policy.rules[i].refundDescription.trim(),
      ),
  );
  return same?.value ?? "";
}

export function applyRefundPreset(value: string): RefundCancellationPolicyDto | null {
  const preset = REFUND_PRESETS.find((p) => p.value === value);
  return preset ? { rules: preset.rules.map((rule) => ({ ...rule })) } : null;
}

/** 내용을 적은 줄만(앞뒤 공백은 지움). 손님 화면도 빈 줄은 빼고 보인다 */
export function filledRefundRules(policy: RefundCancellationPolicyDto): RefundRuleItemDto[] {
  return (policy.rules ?? [])
    .map((rule) => ({ ...rule, refundDescription: rule.refundDescription.trim() }))
    .filter((rule) => rule.refundDescription !== "");
}

/** "픽업 당일" · "픽업 3일 전" — 손님 화면의 규정 표와 같은 말 */
export function refundDayLabel(daysBeforePickup: number): string {
  return daysBeforePickup === 0 ? "픽업 당일" : `픽업 ${daysBeforePickup}일 전`;
}

/**
 * 글 칸에 보일 규정. 날짜마다 정한 규정은 한 줄씩 이어 적는다.
 * 카드의 "이날까지 취소하면 전액 환불"은 "픽업 7일 전까지 취소하면 전액 환불"로.
 */
export function refundPolicyToText(policy: RefundCancellationPolicyDto): string {
  if (policy.text !== undefined) return policy.text;
  return filledRefundRules(policy)
    .map(({ daysBeforePickup, refundDescription }) => {
      const day = refundDayLabel(daysBeforePickup);
      return /^이날(까지|부터)/.test(refundDescription)
        ? refundDescription.replace(/^이날/, day)
        : `${day}: ${refundDescription}`;
    })
    .join("\n");
}

/** 지금 고른 카드. 아직 아무것도 안 골랐으면 "". 카드와 다르게 정해 둔 규정은 "직접 적기" */
export function refundChoiceOf(policy: RefundCancellationPolicyDto): string {
  if (policy.text !== undefined) return REFUND_CUSTOM;
  return matchRefundPreset(policy) || (filledRefundRules(policy).length > 0 ? REFUND_CUSTOM : "");
}

/** 카드에서 채운 글을 아직 고치지 않았는지 */
export function isRefundPresetText(text: string): boolean {
  return REFUND_PRESETS.some(
    ({ rules }) => refundPolicyToText({ rules: [...rules] }) === text.trim(),
  );
}

/**
 * 저장할 때 보낼 규정. 글 칸을 고치지 않았으면 날짜마다 정한 줄을 그대로 보낸다
 * (스토어 정보의 다른 칸만 고쳐 저장해도 손님에게 보이던 표가 바뀌지 않게).
 */
export function refundPolicyForSave(
  policy: RefundCancellationPolicyDto,
): RefundCancellationPolicyDto {
  if (policy.text !== undefined) return { rules: [], text: policy.text.trim() };
  return { rules: filledRefundRules(policy) };
}

/** 폼 검증: 고칠 곳 문구 또는 null */
export function validateRefundCancellationPolicy(
  policy: RefundCancellationPolicyDto,
): string | null {
  if (policy.text === undefined) {
    return filledRefundRules(policy).length > 0 ? null : "환불 규정을 하나 골라 주세요";
  }
  const text = policy.text.trim();
  if (!text) return "환불 규정을 적어 주세요";
  if (text.length > REFUND_TEXT_MAX) {
    return `${REFUND_TEXT_MAX.toLocaleString("ko-KR")}자까지 적을 수 있어요`;
  }
  return null;
}
