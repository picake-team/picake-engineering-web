import {
  ProductType,
  type ProductOrderMethod,
} from "@/apps/web-seller/features/product/types/product.dto";
import { cn } from "@/apps/web-seller/common/utils/classname.util";

export const PRODUCT_TYPES = [
  { value: ProductType.BASIC_CAKE, label: "기본 케이크", desc: "정해진 디자인으로 만들어요" },
  { value: ProductType.CUSTOM_CAKE, label: "커스텀 케이크", desc: "손님 요청대로 디자인해요" },
];

/** 커스텀 케이크의 주문 받는 방법(기획 I-01). 견적 받기면 손님 화면에 예약신청 대신 "이 디자인으로 견적 받기" */
export const ORDER_METHODS: { value: ProductOrderMethod; label: string; desc: string }[] = [
  { value: "RESERVATION", label: "예약 받기", desc: "판매가로 바로 예약해요" },
  { value: "QUOTE", label: "견적 받기", desc: "디자인을 보고 가격을 정해요" },
];

/** 종류·주문 받는 방법처럼 둘 중 하나를 고르는 카드(휴대폰: 얇은 주황 테두리 + 주황 점, PC: 테두리) */
export function ProductChoiceCards<T extends string>({
  ariaLabel,
  items,
  value,
  inFrame,
  disabled,
  onPick,
}: {
  ariaLabel: string;
  items: { value: T; label: string; desc: string }[];
  value: T | undefined;
  inFrame: boolean;
  disabled?: boolean;
  onPick: (value: T) => void;
}) {
  return (
    <div
      className={inFrame ? "grid grid-cols-2 gap-2" : "grid gap-2 sm:grid-cols-2"}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {items.map((t) => {
        const on = value === t.value;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onPick(t.value)}
            className={
              inFrame
                ? // 고른 카드: 얇은 주황 테두리 + 주황 점만(바탕은 흰색)
                  cn(
                    "relative flex flex-col gap-1 rounded-control bg-white p-4 text-left font-app",
                    on ? "border-[1.5px] border-brand p-[15.5px]" : "border border-ink-200",
                  )
                : `rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    on ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50"
                  }`
            }
          >
            <span
              className={
                inFrame ? "pr-6 text-body font-bold text-ink-900" : "block text-sm font-medium"
              }
            >
              {t.label}
            </span>
            <span
              className={
                inFrame ? "text-caption text-ink-600" : "block text-xs text-muted-foreground"
              }
            >
              {t.desc}
            </span>
            {inFrame ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute right-3 top-3 inline-block size-5 rounded-full bg-white",
                  on ? "border-[6px] border-brand" : "border-[1.5px] border-ink-200",
                )}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
