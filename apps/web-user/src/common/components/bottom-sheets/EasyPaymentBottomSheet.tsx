"use client";

import { tossTransferUrl } from "@/apps/web-user/features/order/utils/toss-transfer.util";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { useEffect, useRef, useState } from "react";
import { BottomSheet } from "@/apps/web-user/common/components/bottom-sheets/BottomSheet";
import { Modal } from "@/apps/web-user/common/components/modals/Modal";
import { Toast } from "@/apps/web-user/common/components/toast/Toast";
import { BottomSheetOptionList } from "./BottomSheetOptionList";
import { APP_ONLY_MODAL } from "@/apps/web-user/common/constants/messages.constant";
import {
  isWebViewEnvironment,
  openExternalInApp,
} from "@/apps/web-user/common/utils/webview.bridge";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";

function isMobileDevice(): boolean {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/** 스키마 실행 후 이탈이 없으면 미설치로 판단하는 대기 시간 */
const APP_LAUNCH_TIMEOUT_MS = 1500;

interface EasyPaymentBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** 입금하려는 예약 고유 식별자 (애널리틱스용) */
  reservationId: string;
  bankAccountNumber?: string | null;
  bankName?: string | null;
  amount: number;
}

export function EasyPaymentBottomSheet({
  isOpen,
  onClose,
  reservationId,
  bankAccountNumber,
  bankName,
  amount,
}: EasyPaymentBottomSheetProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isNotInstalledToastOpen, setIsNotInstalledToastOpen] = useState(false);

  // 실행 감지 중인 리스너/타이머 정리 함수
  const cleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanupRef.current?.(), []);

  // 간편 입금하기 바텀시트 노출
  useEffect(() => {
    if (isOpen) {
      trackEvent("view_easy_payment_option", { reservation_id: reservationId });
    }
  }, [isOpen, reservationId]);

  /**
   * 외부 앱 스키마를 실행한다. 앱에서는 앱이 열었는지 답해 준다(열 앱이 없으면 reject).
   * 브라우저는 앱 전환 여부로 설치 상태를 판단한다 — 앱이 열리면 페이지가 백그라운드로 내려가고, 미설치면 화면에 그대로 남는다.
   */
  const handleDeepLink = (url: string) => {
    if (!isMobileDevice()) {
      setIsModalOpen(true);
      return;
    }

    cleanupRef.current?.();

    if (isWebViewEnvironment()) {
      // 시트는 열지 못했을 때 닫지 않는다 — 다른 결제 수단을 바로 고를 수 있어야 함
      openExternalInApp(url).then(onClose, () => setIsNotInstalledToastOpen(true));
      return;
    }

    let hasLeftPage = false;
    const markLeftOnHidden = () => {
      if (document.hidden) hasLeftPage = true;
    };
    const markLeft = () => {
      hasLeftPage = true;
    };

    document.addEventListener("visibilitychange", markLeftOnHidden);
    window.addEventListener("pagehide", markLeft);
    window.addEventListener("blur", markLeft);

    const timer = window.setTimeout(() => {
      cleanup();
      // 앱으로 전환됐다면 시트를 닫고, 그대로 남아 있으면 미설치로 안내
      if (hasLeftPage || document.hidden) {
        onClose();
        return;
      }
      // 시트는 닫지 않는다 — 다른 결제 수단을 바로 고를 수 있어야 함
      setIsNotInstalledToastOpen(true);
    }, APP_LAUNCH_TIMEOUT_MS);

    const cleanup = () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", markLeftOnHidden);
      window.removeEventListener("pagehide", markLeft);
      window.removeEventListener("blur", markLeft);
      cleanupRef.current = null;
    };
    cleanupRef.current = cleanup;

    window.location.href = url;
  };

  return (
    <>
      <BottomSheet
        isOpen={isOpen}
        onClose={onClose}
        title="간편 입금하기"
        footerShadow={false}
        footer={
          <div className="px-5 py-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full h-[52px] rounded-xl border border-gray-100 text-base font-bold text-gray-900"
            >
              취소
            </button>
          </div>
        }
      >
        <div className="pt-5 px-5">
          <div className="flex flex-col gap-0.5 px-3.5 py-2.5 bg-gray-50 rounded-lg">
            <p className="text-xs font-bold text-gray-700">간편 입금이란?</p>
            <p className="text-xs text-gray-700">
              계좌 정보를 자동으로 넣어 바로 이체할 수 있는 서비스예요.
            </p>
          </div>
        </div>
        <BottomSheetOptionList
          items={[
            {
              icon: { type: "image", src: "/images/contents/toss.png", alt: "토스" },
              label: "토스",
              onClick: () => {
                trackEvent("engage_easy_payment_option", {
                  reservation_id: reservationId,
                  payment_method: "toss",
                });
                handleDeepLink(
                  tossTransferUrl({ bankName, accountNumber: bankAccountNumber, amount }),
                );
              },
            },
            {
              icon: { type: "image", src: "/images/contents/kakao.png", alt: "카카오페이" },
              label: "카카오페이",
              onClick: () => {
                trackEvent("engage_easy_payment_option", {
                  reservation_id: reservationId,
                  payment_method: "kakao",
                });
                handleDeepLink("kakaotalk://kakaopay/money/to");
              },
            },
          ]}
        />
      </BottomSheet>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={APP_ONLY_MODAL.title}
        description={APP_ONLY_MODAL.description}
        confirmText="취소"
        confirmVariant="outline"
        cancelText="앱 다운로드"
        cancelVariant="primary"
        onConfirm={() => setIsModalOpen(false)}
        onCancel={() => {
          // 공식 앱 받기 입구(없는 도메인 pickcake.app으로 가던 것, 11-16 검토)
          window.open(PATHS.APP_DOWNLOAD, "_blank");
          setIsModalOpen(false);
        }}
      />

      {isNotInstalledToastOpen && (
        <Toast
          message="앱이 설치되어 있지 않아요."
          iconName="alertCircle"
          iconClassName="text-red-400"
          onClose={() => setIsNotInstalledToastOpen(false)}
        />
      )}
    </>
  );
}
