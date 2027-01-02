/**
 * 환불 창(SC-77 "환불을 마쳤나요?")의 얼마를 돌려줄지 보는 칸(2027-01-02, 휴대폰·PC 공용).
 * 손님이 요청한 환불은 손님이 예약할 때 동의한 규정과 픽업 며칠 전에 취소했는지를, 가게가 취소한 예약은 전액을 보인다.
 * 전에는 결제 금액과 계좌만 있어 규정과 취소한 날을 다른 화면에서 찾아 맞춰 봐야 했다. 금액은 사장님이 정한다.
 */
import { useLayoutEffect, useRef, useState } from "react";
import { cx } from "@/apps/web-seller/common/ui/cx";
import type { OrderResponseDto } from "@/apps/web-seller/features/order/types/order.dto";
import {
  cancelTimingText,
  getRefundBasis,
  type RefundBasis,
} from "@/apps/web-seller/features/order/utils/refund-basis.util";
import {
  filledRefundRules,
  refundDayLabel,
} from "@/apps/web-seller/features/store/utils/refund-cancellation-policy.util";

const BOX = "flex flex-col gap-1 rounded-control border border-ink-100 p-4";

const FULL_REFUND_REASON: Record<Exclude<RefundBasis, "store-rules">, string> = {
  "store-cancel": "가게에서 취소한 예약이에요",
  "payment-expired": "입금 시간이 지나 취소된 뒤 입금이 확인된 예약이에요",
};

export function RefundBasisBox({ order }: { order: OrderResponseDto }) {
  const basis = getRefundBasis(order);
  if (basis === "store-rules") return <AgreedPolicyBox order={order} />;
  return (
    <div className={BOX}>
      <span className="text-caption text-ink-600">환불 금액</span>
      <span className="text-body font-bold text-ink-900">결제 금액 전액</span>
      <span className="text-sub text-ink-600">{FULL_REFUND_REASON[basis]}</span>
    </div>
  );
}

function AgreedPolicyBox({ order }: { order: OrderResponseDto }) {
  const policy = order.storeRefundCancellationPolicy;
  const text = policy?.text?.trim();
  const rules = policy ? filledRefundRules(policy) : [];
  const hasPolicy = !!text || rules.length > 0;
  const timing = cancelTimingText(order);

  // 규정이 길면 줄여 보이고 "더 보기"(아래 환불 계좌가 화면 밖으로 밀리지 않게, 견적 요청서와 같은 방식)
  const boxRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  useLayoutEffect(() => {
    if (expanded) return;
    const texts = boxRef.current?.querySelectorAll<HTMLElement>("[data-clamp]") ?? [];
    setClamped(Array.from(texts).some((el) => el.scrollHeight > el.clientHeight + 1));
  }, [policy, expanded]);

  return (
    <div ref={boxRef} className={BOX}>
      <span className="text-caption text-ink-600">
        {hasPolicy ? "손님이 동의한 환불 규정" : "환불 규정"}
      </span>
      {timing ? <span className="text-body font-bold text-ink-900">{timing}</span> : null}
      {text ? (
        <p
          data-clamp=""
          className={cx(
            "mt-1 whitespace-pre-wrap text-sub text-ink-700 [overflow-wrap:anywhere]",
            !expanded && "line-clamp-6",
          )}
        >
          {text}
        </p>
      ) : rules.length > 0 ? (
        <div className="mt-1 flex flex-col gap-1.5 text-sub text-ink-700">
          {rules.map(({ daysBeforePickup, refundDescription }, i) => (
            <div key={`${daysBeforePickup}-${i}`} className="flex gap-3">
              <span className="w-[72px] shrink-0 text-ink-600">
                {refundDayLabel(daysBeforePickup)}
              </span>
              <span
                data-clamp=""
                className={cx(
                  "min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]",
                  !expanded && "line-clamp-3",
                )}
              >
                {refundDescription}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <span className="text-sub text-ink-600">정해 둔 환불 규정이 없어요</span>
      )}
      {clamped && !expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-1 self-start text-sub font-semibold text-ink-900 underline"
        >
          더 보기
        </button>
      ) : null}
    </div>
  );
}
