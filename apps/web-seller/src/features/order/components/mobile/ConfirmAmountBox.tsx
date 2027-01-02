/**
 * 예약 확인 창(SC-77 "예약을 확인할까요?")의 손님이 낼 금액.
 * 상담하며 정한 추가 금액이 있으면 "금액 더하기"를 펼쳐 금액과 내용을 적는다. 손님은 입금하기 전에 둘 다 본다.
 */
import { useState } from "react";
import { cx } from "@/apps/web-seller/common/ui/cx";
import { Field, TextInput } from "@/apps/web-seller/common/ui/Field";
import { Icon } from "@/apps/web-seller/common/ui/icons";
import { formatWon } from "@/apps/web-seller/common/utils/won.util";
import {
  EXTRA_PRICE_LIMITS,
  EXTRA_PRICE_TODO,
  extraPriceState,
  parseExtraPrice,
  type ExtraPriceInput,
} from "@/apps/web-seller/features/order/utils/extra-price.util";

export function ConfirmAmountBox({
  basePrice,
  value,
  onChange,
}: {
  basePrice: number;
  value: ExtraPriceInput;
  onChange: (next: ExtraPriceInput) => void;
}) {
  const [open, setOpen] = useState(false);
  const state = extraPriceState(value);
  const tooBig = state === "too-big";

  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="-mt-2 flex min-h-13 items-center gap-2 border-b border-ink-100 text-left"
      >
        <span className="flex-1 text-body font-semibold text-ink-900">금액 더하기</span>
        {/* 접어도 적은 것은 남는다 — 얼마를 더하는지, 덜 적어 예약을 확인할 수 없는지 접은 줄에서 보이게 */}
        {open || state === "none" ? null : state === "ready" ? (
          <span className="text-sub tabular-nums text-ink-600">+{formatWon(value.price)}</span>
        ) : (
          <span className="text-sub font-semibold text-brand-ink">{EXTRA_PRICE_TODO[state]}</span>
        )}
        <span className={cx("shrink-0 text-ink-400 transition-transform", open && "rotate-180")}>
          <Icon name="chevronDown" size={18} strokeWidth={2} />
        </span>
      </button>
      {open ? (
        <div className="flex flex-col gap-4 border-b border-ink-100 py-4">
          <Field
            label={state === "no-price" ? "추가 금액 (필수)" : "추가 금액"}
            error={tooBig ? EXTRA_PRICE_TODO["too-big"] : undefined}
            trailing={<span className="flex h-12 items-center text-body text-ink-900">원</span>}
          >
            {(p) => (
              <TextInput
                id={p.id}
                aria-describedby={p.describedBy}
                invalid={p.invalid}
                inputMode="numeric"
                autoComplete="off"
                // 펼치면 바로 적게(적으려고 누른 줄이라 키보드를 올린다)
                autoFocus
                className="text-right"
                placeholder="예: 5,000"
                value={value.price ? value.price.toLocaleString("ko-KR") : ""}
                onChange={(e) => onChange({ ...value, price: parseExtraPrice(e.target.value) })}
              />
            )}
          </Field>
          <Field
            label={value.price > 0 ? "추가 내용 (필수)" : "추가 내용"}
            helper="손님에게 그대로 보여요"
          >
            {(p) => (
              <TextInput
                id={p.id}
                aria-describedby={p.describedBy}
                autoComplete="off"
                maxLength={EXTRA_PRICE_LIMITS.REASON_MAX}
                placeholder="예: 꽃 추가, 도안 추가"
                value={value.reason}
                onChange={(e) => onChange({ ...value, reason: e.target.value })}
              />
            )}
          </Field>
        </div>
      ) : null}
      <div className="flex min-h-13 items-center justify-between gap-3">
        <span className="text-body text-ink-600">손님이 낼 금액</span>
        <span className="text-heading font-bold tabular-nums text-ink-900">
          {formatWon(basePrice + value.price)}
        </span>
      </div>
    </div>
  );
}
