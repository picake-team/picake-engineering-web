import { NO_REPLAY } from "@/apps/web-user/common/constants/replay.constant";
import { isDepositClaimOnly } from "@/apps/web-user/features/order/utils/refund-basis.util";
import { Icon } from "@/apps/web-user/common/components/icons";
import { getBankLabel } from "@/apps/web-user/common/utils/bank.util";
import { OrderResponse, OrderStatus } from "@/apps/web-user/features/order/types/order.type";
import { OrderDetailSectionTitle } from "./OrderDetailSectionTitle";
import { PaymentPendingActions } from "./PaymentPendingActions";
import { copyText } from "@/apps/web-user/common/utils/clipboard.util";

const UNPAID_STATUSES: OrderStatus[] = [
  OrderStatus.RESERVATION_REQUESTED,
  OrderStatus.PAYMENT_PENDING,
];

interface PaymentInfoSectionProps {
  order: OrderResponse;
}

export function PaymentInfoSection({ order }: PaymentInfoSectionProps) {
  // 취소완료는 입금 전에 취소된 예약이다(입금 뒤면 취소환불). 표시가 없으면 "총 결제금액"만 남아 낸 돈처럼 읽혔다(12-23 검토).
  // 마감 뒤 입금했다고 알린 예약은 확인 전이라 어느 쪽으로도 적지 않는다
  const isUnpaid =
    UNPAID_STATUSES.includes(order.orderStatus) ||
    (order.orderStatus === OrderStatus.CANCEL_COMPLETED &&
      !order.depositorName &&
      !isDepositClaimOnly(order));
  const isPaymentPending = order.orderStatus === OrderStatus.PAYMENT_PENDING;

  return (
    <section className="px-5">
      <OrderDetailSectionTitle>결제 정보</OrderDetailSectionTitle>
      <dl className="space-y-2">
        <div className="flex items-center gap-10">
          <dt className="w-[70px] text-sm text-gray-500 shrink-0">결제방식</dt>
          <dd className="text-sm text-gray-900">계좌이체</dd>
        </div>
        {/* 가게가 예약을 확인하며 금액을 더했으면 무엇이 얼마나 늘었는지 — 입금하면 이 금액에 동의한 것이라 계좌보다 위에 */}
        {order.extraPrice ? (
          <>
            <div className="flex items-center gap-10">
              <dt className="w-[70px] text-sm text-gray-500 shrink-0">예약 금액</dt>
              <dd className="text-sm text-gray-900">
                {(order.totalPrice - order.extraPrice).toLocaleString()}원
              </dd>
            </div>
            <div className="flex items-start gap-10">
              <dt className="w-[70px] text-sm text-gray-500 shrink-0">추가 금액</dt>
              <dd className="min-w-0 text-sm text-gray-900">
                {order.extraPrice.toLocaleString()}원
                <span className="block break-words text-gray-500">{order.extraPriceReason}</span>
              </dd>
            </div>
          </>
        ) : null}
        <div className="flex items-center gap-10">
          <dt className="w-[70px] text-sm text-gray-500 shrink-0">총 결제금액</dt>
          <dd className="flex items-center gap-1.5 text-sm text-gray-900">
            <span className="font-bold">{order.totalPrice.toLocaleString()}원</span>
            {isUnpaid && (
              <span className="text-2xs font-bold rounded px-1 py-0.5 text-gray-500 bg-gray-50">
                미결제
              </span>
            )}
          </dd>
        </div>

        {isPaymentPending && order.storeBankAccountNumber && (
          <div className="relative pt-4 after:content-[''] after:absolute after:top-1 after:left-0 after:w-full after:h-px after:bg-gray-50 space-y-2">
            <div className="flex items-center gap-10 ">
              <dt className="w-[70px] text-sm text-gray-500 shrink-0">계좌번호</dt>
              <dd className="flex-1 min-w-0 flex items-center gap-1 text-sm text-gray-900">
                <span className={`${NO_REPLAY} truncate`}>
                  {getBankLabel(order.storeBankName)} {order.storeBankAccountNumber}
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(order.storeBankAccountNumber ?? "")}
                  className="text-gray-400 w-4 h-4 shrink-0"
                  aria-label="계좌번호 복사"
                >
                  <Icon name="copy" width={16} height={16} />
                </button>
              </dd>
            </div>
            <div className="flex items-center gap-10">
              <dt className="w-[70px] text-sm text-gray-500 shrink-0">은행</dt>
              <dd className="text-sm text-gray-900">{getBankLabel(order.storeBankName)}</dd>
            </div>
            <div className="flex items-center gap-10">
              <dt className="w-[70px] text-sm text-gray-500 shrink-0">예금주명</dt>
              <dd className={`${NO_REPLAY} text-sm text-gray-900`}>
                {order.storeAccountHolderName}
              </dd>
            </div>
          </div>
        )}
      </dl>

      {isPaymentPending && <PaymentPendingActions order={order} />}
    </section>
  );
}
