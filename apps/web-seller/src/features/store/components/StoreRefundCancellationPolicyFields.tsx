import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Label } from "@/apps/web-seller/common/components/labels/Label";
import { BaseInput as Input } from "@/apps/web-seller/common/components/inputs/BaseInput";
import { BaseButton as Button } from "@/apps/web-seller/common/components/buttons/BaseButton";
import { useInMobileFrame } from "@/apps/web-seller/common/components/layouts/mobile-frame.context";
import { ChipGroup } from "@/apps/web-seller/common/ui/Choice";
import { TextInput } from "@/apps/web-seller/common/ui/Field";
import { Icon } from "@/apps/web-seller/common/ui/icons";
import { cx } from "@/apps/web-seller/common/ui/cx";
import type { RefundCancellationPolicyDto } from "@/apps/web-seller/features/store/types/store.dto";
import {
  appendRefundRule,
  applyRefundPreset,
  findRefundRuleProblem,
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

const PRESET_OPTIONS = REFUND_PRESETS.map(({ value, label }) => ({ value, label }));

export const StoreRefundCancellationPolicyFields: React.FC<Props> = ({
  policy,
  onChange,
  sectionError,
}) => {
  const rules = policy.rules ?? [];
  const inFrame = useInMobileFrame();
  // 저장을 눌러 막힌 뒤에만: 어느 줄의 어느 칸인지까지 보인다(2027-01-02, 전에는 맨 아래 한 줄뿐이라 빈 칸을 찾기 어려웠다)
  const problem = sectionError ? findRefundRuleProblem(policy) : null;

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

  if (inFrame) {
    // 휴대폰(디자인 A66b): "픽업 [n] 일 전 ×" 아래에 조건 칸을 가로 가득 — 한 줄에 두면 조건 글이 열 글자쯤에서 잘렸다.
    // 넓은 화면(PC)은 한 줄
    return (
      <div className="flex flex-col gap-3 font-app">
        <ChipGroup
          label="자주 쓰는 규정"
          options={PRESET_OPTIONS}
          value={matchRefundPreset(policy)}
          onChange={(value) => {
            const next = applyRefundPreset(value);
            if (next) onChange(next);
          }}
        />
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
          <p className="text-caption font-semibold text-brand-ink">{problem.message}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PRESET_OPTIONS.map(({ value, label }) => (
          <Button
            key={value}
            type="button"
            variant={matchRefundPreset(policy) === value ? "default" : "outline"}
            size="sm"
            onClick={() => {
              const next = applyRefundPreset(value);
              if (next) onChange(next);
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-muted/10">
        <div className="flex items-center justify-end gap-2 border-b border-border bg-muted/30 px-3 py-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-dashed text-muted-foreground hover:text-foreground"
            disabled={rules.length >= 30}
            onClick={() => onChange(appendRefundRule(policy))}
          >
            <Plus className="h-3.5 w-3.5" />
            추가
          </Button>
        </div>
        <div className="space-y-2 p-3">
          {rules.map((row, index) => (
            <div
              key={index}
              className="flex flex-nowrap items-center gap-2 rounded-md border border-border bg-background p-3 sm:gap-3"
            >
              <span className="text-sm text-muted-foreground shrink-0">픽업</span>
              <div className="w-[72px] shrink-0 sm:w-[100px]">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  required
                  aria-label={`픽업 며칠 전 (${index + 1}번째)`}
                  value={row.daysBeforePickup ?? ""}
                  onChange={(e) => daysChange(index, e.target.value)}
                />
              </div>
              <span className="text-sm text-muted-foreground shrink-0">일 전</span>
              <div className="min-w-0 flex-1">
                <Label className="sr-only">환불·취소 조건</Label>
                <Input
                  required
                  aria-invalid={problem?.index === index || undefined}
                  className={cx(problem?.index === index && "border-destructive")}
                  placeholder="예: 이날까지 취소하면 50% 환불"
                  value={row.refundDescription}
                  onChange={(e) =>
                    onChange(
                      updateRefundRuleAt(policy, index, { refundDescription: e.target.value }),
                    )
                  }
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="ml-auto shrink-0 text-destructive"
                disabled={rules.length <= 1}
                onClick={() => onChange(removeRefundRuleAt(policy, index))}
                aria-label={`${index + 1}번째 규칙 삭제`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      {problem ? (
        <p className="text-sm text-destructive">
          {problem.index === null ? "" : `${problem.index + 1}번째 줄: `}
          {problem.message}
        </p>
      ) : null}
    </div>
  );
};
