"use client";

import { InfoNotice } from "@/apps/web-user/common/components/notice/InfoNotice";
import { BUSINESS_INFO } from "@/apps/web-user/common/constants/site.constants";
import { LabeledInput } from "@/apps/web-user/common/components/inputs/LabeledInput";
import { Checkbox } from "@/apps/web-user/common/components/inputs/Checkbox";
import { fromAutofillPhone } from "@/apps/web-user/common/utils/phone-input.util";
import {
  formatRefundRulePeriodLabel,
  visibleRefundRules,
  type RefundCancellationPolicy,
  type StoreSellerInfo,
} from "@/apps/web-user/features/store/types/store.type";
import { sellerInfoLines } from "@/apps/web-user/features/store/utils/store-seller-info.util";

interface ReservationContactAgreementsProps {
  reserverName: string;
  setReserverName: (value: string) => void;
  reserverPhone: string;
  setReserverPhone: (value: string) => void;
  agreePayment: boolean;
  setAgreePayment: (value: boolean) => void;
  agreeRefund: boolean;
  setAgreeRefund: (value: boolean) => void;
  agreeOptionChange: boolean;
  setAgreeOptionChange: (value: boolean) => void;
  allAgreed: boolean;
  handleToggleAllAgreements: (value: boolean) => void;
  /** 판매자 환불·취소 규정. 미정의면 안내 박스에서만 빈 메시지 노출 */
  refundCancellationPolicy?: RefundCancellationPolicy;
  /** 판매자 정보(가게 상세 sellerInfo). 없으면(예시 가게·옛 응답) 거래 당사자 칸에 문장만 */
  sellerInfo?: StoreSellerInfo | null;
  /** 로그인 전이면 예약자 칸은 비워 둬도 된다고 알린다 */
  isAuthenticated?: boolean;
  /** 견적으로 예약(기획 I-01)이면 옵션이 없어 "날짜 변경 규정"으로, 주문 제작 소요시간 안내는 빼고 */
  variant?: "product" | "quote";
}

/**
 * 예약 창 아래쪽(예약정보 확인·필수 동의 항목·결제·환불 안내). 상품 예약과 견적 예약이 같이 쓴다.
 */
export function ReservationContactAgreements({
  reserverName,
  setReserverName,
  reserverPhone,
  setReserverPhone,
  agreePayment,
  setAgreePayment,
  agreeRefund,
  setAgreeRefund,
  agreeOptionChange,
  setAgreeOptionChange,
  allAgreed,
  handleToggleAllAgreements,
  refundCancellationPolicy,
  sellerInfo,
  isAuthenticated = true,
  variant = "product",
}: ReservationContactAgreementsProps) {
  const refundRules = visibleRefundRules(refundCancellationPolicy);
  const sellerLines = sellerInfoLines(sellerInfo);
  const isQuote = variant === "quote";
  return (
    <>
      <div className="px-5 py-10 flex flex-col border-b-[14px] border-gray-50">
        <h2 className="mb-1 py-2.5 text-lg font-bold text-gray-900">예약정보 확인</h2>
        <InfoNotice
          message={
            isAuthenticated
              ? "예약 연락을 위해 판매자에게 전달돼요."
              : "비워 두면 로그인한 뒤 가입한 이름·번호로 채워요. 예약 연락을 위해 판매자에게 전달돼요."
          }
          tone="gray"
          className="mb-1"
        />
        <div className="flex flex-col gap-4">
          <div className="py-3">
            <LabeledInput
              id="reserver-name"
              label="예약자명"
              type="text"
              autoComplete="name"
              value={reserverName}
              onChange={(e) => setReserverName(e.target.value)}
              // 서버 한도(50자)와 같게 — 넘기면 영어 오류가 뜨던 것(11-16 검토)
              maxLength={50}
              placeholder="예약자명을 입력해주세요."
              clearable
              onClear={() => setReserverName("")}
            />
          </div>
          <div className="py-3">
            <LabeledInput
              id="reserver-phone"
              label="핸드폰번호"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={reserverPhone}
              // 기기 자동완성이 "+82 10-…"로 채우면 국내 번호로(손으로 쓴 하이픈은 그대로)
              onChange={(e) => setReserverPhone(fromAutofillPhone(e.target.value))}
              placeholder="휴대폰 번호를 입력해주세요."
              clearable
              onClear={() => setReserverPhone("")}
            />
          </div>
        </div>
      </div>
      <div className="px-5 py-10 flex flex-col">
        <h2 className="mb-[18px] text-sm font-bold text-gray-900">필수 동의 항목</h2>
        <Checkbox checked={allAgreed} onChange={handleToggleAllAgreements} label="모두 동의해요" />
        <div className="border-t border-gray-50 my-3" />
        <div className="flex flex-col gap-2">
          <Checkbox checked={agreePayment} onChange={setAgreePayment} label="결제 방법 확인" />
          <Checkbox checked={agreeRefund} onChange={setAgreeRefund} label="환불/취소 규정 동의" />
          <Checkbox
            checked={agreeOptionChange}
            onChange={setAgreeOptionChange}
            label={isQuote ? "날짜 변경 규정 동의" : "날짜 및 옵션 변경 규정 동의"}
          />
        </div>

        <div className="flex flex-col gap-5 mt-6 p-4 bg-gray-50 rounded-lg">
          {/* 통신판매중개자 고지(전자상거래법 제20조 ①, 시행규칙 제11조의2 ①3: 청약 확인 절차에서 알림,
              ②: 글씨는 계약 당사자(가게 이름 14px)보다 작지 않게 — 2026-11-29 운영자 결정) */}
          <div>
            <h3 className="text-2sm font-bold text-gray-900 mb-1">거래 당사자</h3>
            <p className="text-sm text-gray-900">
              {BUSINESS_INFO.name}는 통신판매중개자로서 통신판매의 당사자가 아니에요. 예약한
              케이크와 거래에 대한 책임은 가게에 있어요.
            </p>
            {/* 판매자 정보(전자상거래법 제20조 ②: 청약 전까지 제공, hq 법무 LG-01). 가게·상품 화면에는 두지 않고 이 창 한 곳에만 */}
            {sellerLines.length > 0 && (
              <div className="mt-2 break-keep text-2sm leading-[1.7] text-gray-600">
                {sellerLines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            )}
          </div>
          <div>
            <h3 className="text-2sm font-bold text-gray-900 mb-1">결제 안내</h3>
            <p className="text-2sm text-gray-900">
              결제는 <span className="font-bold">계좌이체</span>로 해요. 판매자가 예약을 확인하면
              입금 정보를 알려 드려요.
            </p>
          </div>
          <div>
            <h3 className="text-2sm font-bold text-gray-900 mb-2.5">환불/취소 규정</h3>
            {refundRules.length === 0 ? (
              <p className="text-2sm text-gray-500">등록된 환불·취소 규정이 없어요.</p>
            ) : (
              <div className="rounded-lg border border-gray-100 bg-white overflow-hidden">
                {refundRules.map(({ daysBeforePickup, refundDescription }, index) => (
                  <div
                    key={`${daysBeforePickup}-${index}`}
                    className="flex items-center text-2sm text-gray-900 border-b border-gray-100 last:border-b-0"
                  >
                    <span className="w-[110px] px-4 py-3 text-gray-500 border-r border-gray-100 shrink-0">
                      {formatRefundRulePeriodLabel(daysBeforePickup)}
                    </span>
                    <span className="px-4 py-3 text-gray-900">{refundDescription}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <h3 className="text-2sm font-bold text-gray-900 mb-1">노쇼 정책</h3>
            <p className="text-2sm text-gray-900">노쇼하면 서비스 이용이 제한될 수 있어요.</p>
          </div>
          <div>
            <h3 className="text-2sm font-bold text-gray-900 mb-1">
              {isQuote ? "날짜 변경 규정" : "날짜 및 옵션 변경 규정"}
            </h3>
            <p className="text-2sm text-gray-900">
              {isQuote
                ? "픽업 날짜는 예약신청 상태에서만 바꿀 수 있어요. 케이크 내용은 채팅으로 가게와 정해요."
                : "옵션은 예약신청 상태에서만 바꿀 수 있어요."}
            </p>
            <p className="text-2sm text-gray-900">
              예약 상태: 예약신청 → 입금대기 → 입금완료 → 예약확정
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
