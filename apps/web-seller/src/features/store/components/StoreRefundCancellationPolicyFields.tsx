import React, { useRef, useState } from "react";
import { ChoiceCards, type ChoiceCardItem } from "@/apps/web-seller/common/ui/Choice";
import { TextInput } from "@/apps/web-seller/common/ui/Field";
import { Icon } from "@/apps/web-seller/common/ui/icons";
import type { RefundCancellationPolicyDto } from "@/apps/web-seller/features/store/types/store.dto";
import {
  appendRefundRule,
  applyRefundPreset,
  findRefundRuleProblem,
  isRefundPolicyBlank,
  matchRefundPreset,
  REFUND_PRESETS,
  removeRefundRuleAt,
  updateRefundRuleAt,
} from "@/apps/web-seller/features/store/utils/refund-cancellation-policy.util";

interface Props {
  policy: RefundCancellationPolicyDto;
  onChange: (next: RefundCancellationPolicyDto) => void;
  sectionError?: string;
}

const CUSTOM = "custom";
const CARDS: readonly ChoiceCardItem<string>[] = [
  ...REFUND_PRESETS.map(({ value, label, lines }) => ({ value, label, desc: lines })),
  { value: CUSTOM, label: "직접 정하기", desc: "날짜와 환불 내용을 직접 적어요" },
];

/**
 * 환불·취소 규정(2027-01-02 카드로 바꿈): 자주 쓰는 두 가지나 "직접 정하기"에서 하나만 고른다. 직접 정할 때만 줄이 보인다.
 * 전에는 처음부터 빈 줄(며칠 전 · 얼마 환불)을 적어야 해서 등록하다 여기서 막혔다.
 */
export const StoreRefundCancellationPolicyFields: React.FC<Props> = ({
  policy,
  onChange,
  sectionError,
}) => {
  const rules = policy.rules ?? [];
  const [picksCustom, setPicksCustom] = useState(false);
  // 직접 적던 줄: 다른 카드를 눌러 봤다가 돌아와도 그대로 있게
  const written = useRef<RefundCancellationPolicyDto | null>(null);
  const preset = matchRefundPreset(policy);
  const choice = picksCustom ? CUSTOM : preset || (isRefundPolicyBlank(policy) ? "" : CUSTOM);
  // 저장을 눌러 막힌 뒤에만: 직접 정할 때는 어느 줄의 어느 칸인지까지
  const problem = sectionError ? findRefundRuleProblem(policy) : null;

  const pick = (value: string) => {
    if (value === choice) return;
    if (value === CUSTOM) {
      setPicksCustom(true);
      if (written.current) onChange(written.current);
      return;
    }
    const next = applyRefundPreset(value);
    if (!next) return;
    if (choice === CUSTOM && !preset && !isRefundPolicyBlank(policy)) written.current = policy;
    setPicksCustom(false);
    onChange(next);
  };

  const daysChange = (index: number, value: string) => {
    // type="text"에서도 숫자 검증이 동작하도록 숫자만 추출해 파싱한다.
    const raw = value.replace(/[^\d]/g, "");
    const n = raw === "" ? undefined : Number.parseInt(raw, 10);
    onChange(
      updateRefundRuleAt(policy, index, {
        daysBeforePickup: Number.isFinite(n) ? (n as number) : 0,
      }),
    );
  };

  return (
    <div className="flex flex-col gap-3 font-app">
      <ChoiceCards
        label="환불·취소 규정"
        items={CARDS}
        value={choice}
        onPick={pick}
        columns={1}
        describedBy={problem && !choice ? "refund-policy-problem" : undefined}
      />
      {problem && !choice ? (
        <p
          id="refund-policy-problem"
          role="alert"
          className="text-caption font-semibold text-brand-ink"
        >
          환불 규정을 하나 골라 주세요
        </p>
      ) : null}
      {/* 휴대폰(디자인 A66b): "픽업 [n] 일 전 ×" 아래에 조건 칸을 가로 가득 — 한 줄에 두면 조건 글이 열 글자쯤에서 잘렸다.
          넓은 화면(PC)은 한 줄 */}
      {choice === CUSTOM ? (
        <>
          {rules.map((row, index) => {
            const wrong = problem?.index === index ? problem : null;
            return (
              <div key={index} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
                  <span className="shrink-0 text-body text-ink-900">픽업</span>
                  <TextInput
                    type="text"
                    inputMode="numeric"
                    maxLength={3}
                    required
                    aria-label={`픽업 며칠 전 (${index + 1}번째)`}
                    invalid={wrong?.field === "days"}
                    value={row.daysBeforePickup ?? ""}
                    onChange={(e) => daysChange(index, e.target.value)}
                    className="!w-14 shrink-0 !px-0 text-center"
                  />
                  <span className="mr-auto shrink-0 text-body text-ink-900 md:mr-0">
                    일 전{row.daysBeforePickup === 0 ? "(당일)" : ""}
                  </span>
                  <TextInput
                    required
                    aria-label={`환불·취소 조건 (${index + 1}번째)`}
                    placeholder="예: 이날까지 취소하면 50% 환불"
                    invalid={wrong?.field === "description"}
                    value={row.refundDescription}
                    onChange={(e) =>
                      onChange(
                        updateRefundRuleAt(policy, index, { refundDescription: e.target.value }),
                      )
                    }
                    className="order-last md:order-none md:!w-auto md:min-w-0 md:flex-1"
                  />
                  <button
                    type="button"
                    aria-label={`${index + 1}번째 규칙 삭제`}
                    disabled={rules.length <= 1}
                    onClick={() => onChange(removeRefundRuleAt(policy, index))}
                    className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-700 before:absolute before:-inset-1 before:content-[''] disabled:opacity-40"
                  >
                    <Icon name="close" size={16} strokeWidth={2} />
                  </button>
                </div>
                {wrong ? (
                  <p role="alert" className="text-caption font-semibold text-brand-ink">
                    {wrong.message}
                  </p>
                ) : null}
              </div>
            );
          })}
          <button
            type="button"
            disabled={rules.length >= 30}
            onClick={() => onChange(appendRefundRule(policy))}
            className="h-12 rounded-control border border-dashed border-ink-200 bg-white text-sub font-bold text-ink-700 active:bg-ink-50 disabled:opacity-40"
          >
            + 추가
          </button>
          {problem?.index === null ? (
            <p role="alert" className="text-caption font-semibold text-brand-ink">
              {problem.message}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
