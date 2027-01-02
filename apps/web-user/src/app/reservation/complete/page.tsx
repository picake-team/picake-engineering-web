"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { itemBasePrice } from "@/apps/web-user/features/order/utils/order-item-price.util";
import { Button } from "@/apps/web-user/common/components/buttons/Button";
import { ExtraPriceNote } from "@/apps/web-user/features/order/components/ExtraPriceNote";
import { OrderStatus } from "@/apps/web-user/features/order/types/order.type";
import { Icon } from "@/apps/web-user/common/components/icons";
import { useOrderDetail } from "@/apps/web-user/features/order/hooks/queries/useOrderDetail";
import { useProductDetail } from "@/apps/web-user/features/product/hooks/queries/useProductDetail";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { navigateBack } from "@/apps/web-user/common/utils/navigate-back.util";
import { Toast } from "@/apps/web-user/common/components/toast/Toast";
import { LoadErrorState } from "@/apps/web-user/common/components/fallbacks/LoadErrorState";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { formatSelectedOptionValue } from "@/apps/web-user/features/product/utils/custom-option.util";
import {
  COPY_FAILED_IN_BUTTON_MESSAGE,
  copyText,
} from "@/apps/web-user/common/utils/clipboard.util";
import { toKstWall } from "@/apps/web-user/common/utils/kst-wall.util";

const formatDateTime = (dateString: string | null) => {
  if (!dateString) return "";
  const date = toKstWall(dateString);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const dayNames = ["일", "월", "화", "수", "목", "금", "토"];
  const dayOfWeek = dayNames[date.getDay()];
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? "오후" : "오전";
  const displayHours = hours > 12 ? hours - 12 : hours === 0 ? 12 : hours;
  return `${year}.${month}.${day}(${dayOfWeek}) · ${period} ${displayHours}:${minutes
    .toString()
    .padStart(2, "0")}`;
};

export default function ReservationCompletePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = searchParams.get("orderId");
  // 진입 출처. 알림에서 들어온 경우 닫기 시 홈이 아니라 알림 목록으로 복귀한다.
  const from = searchParams.get("from");

  // 닫기(X) 동작. 알림에서 진입했으면 히스토리를 되짚어 알림으로 복귀하고
  // (새 히스토리를 쌓지 않아 스택이 꼬이지 않음), 딥링크 직진입 등 히스토리가
  // 없을 때만 알림 목록으로 대체 이동한다. 그 외 진입은 기존대로 홈으로 이동.
  const handleClose = () => {
    if (from === "alarm") {
      navigateBack(router, { fallbackPath: PATHS.ALARM });
      return;
    }
    router.push("/");
  };
  const [openIndexes, setOpenIndexes] = useState<Set<number>>(new Set());
  // 복사 결과(막혔으면 "복사했어요"라고 하지 않는다, 12-23)
  const [copyResult, setCopyResult] = useState<boolean | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  // 주문 상세조회
  const {
    data: orderData,
    isLoading: isOrderLoading,
    isError: isOrderError,
    refetch: refetchOrder,
  } = useOrderDetail(orderId || "");

  // 상품 상세조회 (주문 데이터가 있을 때만)
  const {
    data: productData,
    isLoading: isProductLoading,
    isError: isProductError,
    refetch: refetchProduct,
  } = useProductDetail(orderData?.productId || "");

  useEffect(() => {
    // 주문 ID가 없으면 홈으로 리다이렉트.
    // 깨진 URL을 히스토리에 남기지 않도록 push가 아닌 replace 사용.
    if (!orderId) {
      router.replace("/");
    }
  }, [orderId, router]);

  // 예약완료 후 결과화면 노출
  const confirmedId = orderData?.id;
  useEffect(() => {
    // 화면으로 돌아올 때마다 주문을 다시 읽으므로 주문 번호로 건다(상태만 바뀌어도 또 나가지 않게)
    if (confirmedId) trackEvent("view_reservation_confirm", { reservation_id: confirmedId });
  }, [confirmedId]);

  // 견적으로 만든 예약(기획 I-01)은 상품이 없어 주문에 남긴 이름·사진·주소로 보여 준다
  const isQuoteOrder = !!orderData && !orderData.productId;
  const isLoading = isOrderLoading || (!isQuoteOrder && isProductLoading);

  if (!orderId) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-sm text-gray-500">예약 정보가 없어요.</div>
      </div>
    );
  }

  // 못 불러오면 "로딩 중"에 멈추지 않고 다시 시도(11-18 디자인 검토 — 실패가 끝없는 로딩으로 보였음).
  // 이미 보여 준 뒤 다시 읽다 실패한 것은 그대로 둔다 — 완료 화면이 사라지면 예약이 안 된 것처럼 보인다(12-23 검토)
  if (
    (isOrderError && !orderData) ||
    (!isQuoteOrder && !!orderData && isProductError && !productData)
  ) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadErrorState
          onRetry={() => {
            void refetchOrder();
            if (!isQuoteOrder) void refetchProduct();
          }}
        />
      </div>
    );
  }

  if (isLoading || !orderData || (!isQuoteOrder && !productData)) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-sm text-gray-500">로딩 중...</div>
      </div>
    );
  }

  const cakeImageUrl = productData?.images[0] || orderData.productImages[0] || "";
  const cakeTitle = productData?.name ?? orderData.productName;

  const pickupAddressText = [
    orderData.pickupRoadAddress ||
      orderData.pickupAddress ||
      productData?.pickupRoadAddress ||
      productData?.pickupAddress,
    orderData.pickupDetailAddress,
  ]
    .filter(Boolean)
    .join(" ");

  const handleAddressCopy = () => {
    if (!pickupAddressText) return;
    void copyText(pickupAddressText).then(setCopyResult);
  };

  return (
    <div className="relative h-screen">
      {cakeImageUrl && (
        <div className="h-[30%] relative overflow-hidden">
          <Image
            src={cakeImageUrl}
            alt={cakeTitle}
            fill
            className="object-cover blur-sm scale-110"
          />
        </div>
      )}

      <div className="absolute bottom-[76px] left-0 right-0 h-[calc(70%-48px)] px-[20px] pt-[56px] bg-white rounded-t-4xl">
        {cakeImageUrl && (
          <div className="absolute top-[-72px] left-1/2 -translate-x-1/2 h-[106px] w-[106px] border-[2px] border-white rounded-2xl overflow-hidden">
            <Image src={cakeImageUrl} alt={cakeTitle} fill className="object-cover" />
          </div>
        )}
        {/* 제목 → 안내 → 예약 내용이 한 줄씩 차례로 올라온다(공용 움직임 값 rise, 80ms 간격) */}
        <p className="mb-[28px] text-xl font-bold text-gray-900 text-center animate-rise motion-reduce:animate-none">
          {orderData.orderStatus === OrderStatus.CONFIRMED ? "예약 완료" : "예약신청 완료"} 🎉
        </p>
        <div className="pb-[60px] h-[calc(100%-56px)] overflow-y-auto">
          {orderData.orderStatus === OrderStatus.RESERVATION_REQUESTED && (
            <p className="flex items-center gap-[8px] mb-[28px] py-[10px] px-[12px] text-sm text-gray-900 bg-blue-50 rounded-xl animate-rise motion-reduce:animate-none [animation-delay:80ms]">
              <Icon name="warning" width={16} height={16} className="text-blue-400" />
              가게가 예약을 확인하면 알림으로 알려 드려요.
            </p>
          )}
          <div className="mb-[20px] animate-rise motion-reduce:animate-none [animation-delay:160ms]">
            <div className="flex items-center justify-between mb-[6px] px-[16px] text-sm">
              <span className="text-gray-500">픽업날짜</span>
              <span className="text-gray-900">{formatDateTime(orderData.pickupDate)}</span>
            </div>
            <div className="relative flex items-start justify-between mb-[24px] px-[16px] text-sm after:content-[''] after:absolute after:bottom-[-12px] after:left-4 after:right-4 after:h-[1px] after:bg-gray-50">
              <span className="text-gray-500">픽업장소</span>
              <span className="flex flex-col items-end text-gray-900">
                <span>{orderData.storeName || "가게 이름 없음"}</span>
                <button
                  type="button"
                  onClick={handleAddressCopy}
                  aria-label="주소 복사"
                  className="flex items-start gap-[4px] text-gray-400 text-2sm text-right"
                >
                  <span>{pickupAddressText}</span>
                  <Icon
                    name="copy"
                    width={16}
                    height={16}
                    className="shrink-0 mt-[1px] text-gray-400"
                  />
                </button>
              </span>
            </div>
            <div className="flex items-center justify-between mb-[6px] px-[16px] text-sm">
              <span className="text-gray-500">결제방식</span>
              <span className="text-gray-900">계좌이체</span>
            </div>
            <div className="flex items-start justify-between gap-4 px-[16px] text-sm">
              <span className="shrink-0 text-gray-500">총 결제금액</span>
              {/* 이 화면을 둔 채 가게가 금액을 더해 확인하면 돌아왔을 때 금액이 바뀌어 있다 */}
              <span className="min-w-0 text-right text-gray-900">
                {orderData.totalPrice.toLocaleString()}원
                <ExtraPriceNote order={orderData} />
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-[20px] animate-rise motion-reduce:animate-none [animation-delay:240ms]">
            {isQuoteOrder && (
              <div className="flex items-center justify-between rounded-lg border border-gray-100 px-[16px] py-[12px]">
                <div className="flex flex-col gap-[4px]">
                  <span className="text-xs text-gray-500">예약상품</span>
                  <span className="flex items-center gap-[2px] text-sm text-gray-900">
                    {cakeTitle}
                    <Icon name="quantity" width="8px" height="8px" />
                    {orderData.totalQuantity}
                  </span>
                </div>
                <div className="flex flex-col items-end gap-[4px]">
                  <span className="text-xs text-gray-500">총 금액</span>
                  <span className="text-sm text-gray-900">
                    {orderData.totalPrice.toLocaleString()}원
                  </span>
                </div>
              </div>
            )}
            {orderData.orderItems.map((item, index) => {
              const isOpen = openIndexes.has(index);
              const sizePrice = item.sizePrice || 0;
              const itemPrice = item.itemPrice;
              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    cardRefs.current[index] = el;
                  }}
                  className="border border-gray-100 rounded-lg"
                >
                  <div className="flex items-center justify-between px-[16px] py-[12px] border-b border-gray-100">
                    <div className="flex flex-col gap-[4px]">
                      <span className="text-xs text-gray-500">예약상품</span>
                      <span className="flex items-center gap-[2px] text-sm text-gray-900">
                        {cakeTitle}
                        <Icon name="quantity" width="8px" height="8px" />
                        {item.quantity}
                      </span>
                    </div>
                    <div className="flex flex-col gap-[4px] items-end">
                      <span className="text-xs text-gray-500">총 금액</span>
                      <span className="text-sm text-gray-900">
                        {(itemPrice * item.quantity).toLocaleString()}원
                      </span>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="flex flex-col gap-[8px] py-[12px] px-[16px] bg-gray-50 border-b border-gray-100">
                      <div className="flex flex-col">
                        <span className="text-xs text-gray-500">상품명</span>
                        <p className="flex items-center justify-between text-2sm text-gray-900">
                          <span>{cakeTitle}</span>
                          <span>{itemBasePrice(item).toLocaleString()}원</span>
                        </p>
                      </div>
                      {item.sizeDisplayName && (
                        <div className="flex flex-col">
                          <span className="text-xs text-gray-500">사이즈</span>
                          <p className="flex items-center justify-between text-2sm text-gray-900">
                            <span>{item.sizeDisplayName}</span>
                            {sizePrice > 0 && <span>+{sizePrice.toLocaleString()}원</span>}
                          </p>
                        </div>
                      )}
                      {item.selectedOptions.map((option) => (
                        <div key={option.optionId} className="flex flex-col">
                          <span className="text-xs text-gray-500">{option.name}</span>
                          <p className="flex items-center justify-between text-2sm text-gray-900">
                            <span className="whitespace-pre-wrap">
                              {formatSelectedOptionValue(option)}
                            </span>
                            {option.price > 0 && <span>+{option.price.toLocaleString()}원</span>}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  <button
                    onClick={() => {
                      const newSet = new Set(openIndexes);
                      if (isOpen) {
                        newSet.delete(index);
                      } else {
                        newSet.add(index);
                        setTimeout(() => {
                          cardRefs.current[index]?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          });
                        }, 100);
                      }
                      setOpenIndexes(newSet);
                    }}
                    className="flex items-center justify-center gap-[4px] w-full h-[42px] text-2sm text-gray-900 bg-gray-50 rounded-b-lg"
                  >
                    {isOpen ? "간략히 보기" : "상세보기"}
                    <Icon
                      name="arrow"
                      width={16}
                      height={16}
                      className={`text-gray-200 transition-transform ${isOpen ? "" : "rotate-180"}`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="fixed bottom-0 left-0 right-0 px-[20px] py-[12px] max-w-[638px] mx-auto bg-white">
            <div className="flex gap-[8px]">
              <Link
                href={`${PATHS.ORDER.DETAIL(orderData.id)}?entry_point=reservation_complete`}
                className="flex-1"
                onClick={() =>
                  trackEvent("engage_reservation_complete_action", {
                    reservation_id: orderData.id,
                    action: "reservation",
                  })
                }
              >
                <Button variant="outline">예약 상세보기</Button>
              </Link>
              <Link
                href="/"
                className="flex-1"
                onClick={() =>
                  trackEvent("engage_reservation_complete_action", {
                    reservation_id: orderData.id,
                    action: "home",
                  })
                }
              >
                <Button variant="outline">홈으로 가기</Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
      <button
        type="button"
        aria-label="닫기"
        className="absolute top-[14px] right-[20px]"
        onClick={handleClose}
      >
        <Icon name="close" width={24} height={24} className="text-white" />
      </button>

      {copyResult !== null && (
        <Toast
          message={copyResult ? "복사했어요" : COPY_FAILED_IN_BUTTON_MESSAGE}
          iconName={copyResult ? "checkCircle" : "alertCircle"}
          iconClassName={copyResult ? "text-green-400" : "text-red-400"}
          variant="row"
          onClose={() => setCopyResult(null)}
        />
      )}
    </div>
  );
}
