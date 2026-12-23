"use client";

import { Modal } from "@/apps/web-user/common/components/modals/Modal";

/**
 * PC에서 "간편 입금하기"를 눌렀을 때. 토스·카카오페이는 휴대폰에서만 열려서 여기서 할 수 있는 길(계좌번호 복사)을 말한다.
 * 전에는 "픽케이크 앱이 필요해요 → 앱 다운로드"였는데 휴대폰 브라우저에서도 되는 일이고,
 * PC에서 그 버튼은 홈 화면을 새 탭으로 열 뿐이었다(12-23 검토).
 */
export function PhoneOnlyPaymentModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="휴대폰에서 할 수 있어요"
      description={
        <>
          토스·카카오페이는 휴대폰에서 열려요.
          <br />
          PC에서는 계좌번호를 복사해 입금해 주세요.
        </>
      }
      confirmText="확인"
      confirmVariant="primary"
      hideCancel
    />
  );
}
