import type {
  RefundCancellationPolicyDto,
  RefundRuleItemDto,
} from "@/apps/web-seller/features/store/types/store.dto";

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

/** API 응답 → 폼용 (`rules` 또는 단일 필드 레거시) */
export function normalizeRefundPolicyFromApi(
  raw:
    | RefundCancellationPolicyDto
    | (Record<string, unknown> & { rules?: unknown })
    | undefined
    | null,
): RefundCancellationPolicyDto {
  if (!raw) return emptyPolicy();

  const asAny = raw as Record<string, unknown>;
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

export function appendRefundRule(policy: RefundCancellationPolicyDto): RefundCancellationPolicyDto {
  if (policy.rules.length >= 30) return policy;
  // 위에서부터 날짜가 가까워지게: 앞 줄보다 하루 가까운 날(0보다 작아지지 않게)
  const last = policy.rules[policy.rules.length - 1]?.daysBeforePickup ?? 1;
  return {
    rules: [
      ...policy.rules,
      {
        daysBeforePickup: Math.max(0, (Number.isInteger(last) ? last : 1) - 1),
        refundDescription: "",
      },
    ],
  };
}

export function removeRefundRuleAt(
  policy: RefundCancellationPolicyDto,
  index: number,
): RefundCancellationPolicyDto {
  if (policy.rules.length <= 1) return policy;
  return { rules: policy.rules.filter((_, i) => i !== index) };
}

export function updateRefundRuleAt(
  policy: RefundCancellationPolicyDto,
  index: number,
  patch: Partial<RefundRuleItemDto>,
): RefundCancellationPolicyDto {
  const rules = policy.rules.map((r, i) => (i === index ? { ...r, ...patch } : r));
  return { rules };
}

/**
 * 보낼 때 조건 글의 앞뒤 공백을 지운다. 검사는 공백을 지우고 500자를 세는데 보낼 때 그대로 두면,
 * 끝에 공백이 붙은 글이 서버(원문 그대로 500자)에서 막혀 "일시적인 오류"가 났다(12-23 검토)
 */
export function trimRefundPolicyForSave(
  policy: RefundCancellationPolicyDto,
): RefundCancellationPolicyDto {
  return {
    rules: policy.rules.map((r) => ({ ...r, refundDescription: r.refundDescription.trim() })),
  };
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

/** 아직 아무것도 안 적은 처음 상태(빈 줄 하나) — 카드도 고르지 않은 것으로 본다 */
export function isRefundPolicyBlank(policy: RefundCancellationPolicyDto): boolean {
  const [first, ...rest] = policy.rules ?? [];
  return !first || (rest.length === 0 && !first.refundDescription.trim());
}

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

export interface RefundRuleProblem {
  /** 몇 번째 줄(0부터). 줄 탓이 아니면 null */
  index: number | null;
  field: "days" | "description" | null;
  message: string;
}

/** 처음 고칠 곳. 어느 줄의 어느 칸인지까지(그 칸을 주황으로 표시하고 커서를 보낸다) */
export function findRefundRuleProblem(
  policy: RefundCancellationPolicyDto,
): RefundRuleProblem | null {
  if (!policy.rules?.length) {
    return { index: null, field: null, message: "환불·취소 규칙을 1개 이상 적어 주세요" };
  }
  if (policy.rules.length > 30) {
    return { index: null, field: null, message: "환불·취소 규칙은 30개까지 적을 수 있어요" };
  }
  for (let index = 0; index < policy.rules.length; index++) {
    const { daysBeforePickup, refundDescription } = policy.rules[index];
    if (!Number.isInteger(daysBeforePickup) || daysBeforePickup < 0 || daysBeforePickup > 999) {
      return { index, field: "days", message: "0~999 사이 숫자로 적어 주세요(0은 픽업 당일)" };
    }
    const desc = refundDescription?.trim() ?? "";
    if (!desc) {
      return {
        index,
        field: "description",
        message: "얼마를 돌려드리는지 적어 주세요 (예: 전액 환불)",
      };
    }
    if (desc.length > 500) {
      return { index, field: "description", message: "500자까지 적을 수 있어요" };
    }
  }
  return null;
}

/** 폼 검증: 오류 메시지 또는 null */
export function validateRefundCancellationPolicy(
  policy: RefundCancellationPolicyDto,
): string | null {
  return findRefundRuleProblem(policy)?.message ?? null;
}
