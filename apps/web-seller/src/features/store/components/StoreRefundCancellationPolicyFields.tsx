import React, { useRef } from "react";
import { ChoiceCards, type ChoiceCardItem } from "@/apps/web-seller/common/ui/Choice";
import { Field, TextArea } from "@/apps/web-seller/common/ui/Field";
import type { RefundCancellationPolicyDto } from "@/apps/web-seller/features/store/types/store.dto";
import {
  applyRefundPreset,
  isRefundPresetText,
  REFUND_CUSTOM,
  REFUND_PRESETS,
  REFUND_TEXT_MAX,
  refundChoiceOf,
  refundPolicyToText,
} from "@/apps/web-seller/features/store/utils/refund-cancellation-policy.util";

interface Props {
  policy: RefundCancellationPolicyDto;
  onChange: (next: RefundCancellationPolicyDto) => void;
  sectionError?: string;
}

const CARDS: readonly ChoiceCardItem<string>[] = [
  ...REFUND_PRESETS.map(({ value, label, lines }) => ({ value, label, desc: lines })),
  { value: REFUND_CUSTOM, label: "직접 적기", desc: "쓰던 규정을 붙여 넣어도 돼요" },
];

/**
 * 환불·취소 규정(2027-01-02): 자주 쓰는 카드 두 장이나 "직접 적기" 중 하나. 직접 적기는 글 한 칸이다.
 * 전에는 직접 적을 때 날짜와 글을 줄마다 나눠 적어, 쓰던 공지를 옮기기 번거롭고 날짜와 글이 서로 안 맞기도 했다.
 * 날짜마다 정해 둔 예전 규정은 글 칸에 이어 보이고, 고치지 않으면 저장해도 그대로다.
 */
export const StoreRefundCancellationPolicyFields: React.FC<Props> = ({
  policy,
  onChange,
  sectionError,
}) => {
  const choice = refundChoiceOf(policy);
  const text = refundPolicyToText(policy);
  // 사장님이 쓴 규정: 다른 카드를 눌러 봤다가 돌아와도 그대로 있게
  const written = useRef<RefundCancellationPolicyDto | null>(null);

  const pick = (value: string) => {
    if (value === choice) return;
    if (value === REFUND_CUSTOM) {
      // 카드를 골라 둔 채면 그 글이 채워져 있어 숫자만 고치면 된다
      onChange(written.current ?? { rules: [], text });
      return;
    }
    const next = applyRefundPreset(value);
    if (!next) return;
    if (choice === REFUND_CUSTOM) {
      // 비웠거나 카드 글 그대로면 남길 것이 없다 — 다음에 "직접 적기"를 누를 때 그때 고른 카드 글로 채운다
      written.current = text.trim() && !isRefundPresetText(text) ? policy : null;
    }
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3 font-app">
      <ChoiceCards
        label="환불·취소 규정"
        items={CARDS}
        value={choice}
        onPick={pick}
        columns={1}
        describedBy={sectionError && !choice ? "refund-policy-problem" : undefined}
      />
      {sectionError && !choice ? (
        <p
          id="refund-policy-problem"
          role="alert"
          className="text-caption font-semibold text-brand-ink"
        >
          {sectionError}
        </p>
      ) : null}
      {choice === REFUND_CUSTOM ? (
        <Field
          error={sectionError}
          counter={`${text.length.toLocaleString("ko-KR")}/${REFUND_TEXT_MAX.toLocaleString("ko-KR")}자`}
        >
          {({ id, describedBy, invalid }) => (
            <TextArea
              id={id}
              aria-label="환불·취소 규정"
              aria-describedby={describedBy}
              invalid={invalid}
              rows={7}
              // 붙여 넣은 긴 규정이 칸 안에서 잘리지 않게 글만큼 늘어난다(모르는 브라우저는 7줄 칸)
              className="min-h-[186px] [field-sizing:content]"
              maxLength={REFUND_TEXT_MAX}
              value={text}
              onChange={(e) => onChange({ rules: [], text: e.target.value })}
              placeholder={
                "예: 픽업 7일 전까지 취소하면 전액 환불\n3일 전까지는 50% 환불\n그 뒤로는 재료를 준비해 환불이 어려워요"
              }
            />
          )}
        </Field>
      ) : null}
    </div>
  );
};
