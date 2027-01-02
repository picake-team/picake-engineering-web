import {
  formatRefundRulePeriodLabel,
  refundPolicyText,
  visibleRefundRules,
  type RefundCancellationPolicy,
} from "@/apps/web-user/features/store/types/store.type";

/**
 * 가게가 정한 환불·취소 규정(상품 이용안내·예약 창·주문 상세·취소 화면이 같이 쓴다).
 * 날짜마다 정한 규정은 표로, 사장님이 직접 적은 글(2027-01-02)은 적은 그대로 보인다.
 */
export function RefundPolicyBox({ policy }: { policy?: RefundCancellationPolicy | null }) {
  const text = refundPolicyText(policy);
  if (text) {
    return (
      <p className="whitespace-pre-wrap rounded-lg border border-gray-100 bg-white px-4 py-[14px] text-2sm text-gray-900 [overflow-wrap:anywhere] [word-break:keep-all]">
        {text}
      </p>
    );
  }

  const refundRules = visibleRefundRules(policy);
  if (refundRules.length === 0) {
    return <p className="text-2sm text-gray-500">등록된 환불·취소 규정이 없어요.</p>;
  }
  return (
    <div className="rounded-lg border border-gray-100 bg-white overflow-hidden">
      {refundRules.map(({ daysBeforePickup, refundDescription }, index) => (
        <div
          key={`${daysBeforePickup}-${index}`}
          className="flex text-2sm text-gray-900 border-b border-gray-100 last:border-b-0"
        >
          <span className="flex w-[110px] shrink-0 items-center border-r border-gray-100 px-4 py-3 text-gray-500">
            {formatRefundRulePeriodLabel(daysBeforePickup)}
          </span>
          <span className="min-w-0 px-4 py-3 text-gray-900 [overflow-wrap:anywhere] [word-break:keep-all]">
            {refundDescription}
          </span>
        </div>
      ))}
    </div>
  );
}
