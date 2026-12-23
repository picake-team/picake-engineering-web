"use client";

import { Modal } from "@/apps/web-user/common/components/modals/Modal";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import { isWebViewEnvironment, openAppSettings } from "@/apps/web-user/common/utils/webview.bridge";

/**
 * 위치 권한 거부 시 설정 유도 모달 (전역 1회 마운트)
 */
export function LocationPermissionModal() {
  const isOpen = useUserCurrentLocationStore((s) => s.isLocationPermissionModalOpen);
  const closeLocationPermissionModal = useUserCurrentLocationStore(
    (s) => s.closeLocationPermissionModal,
  );

  // 브라우저는 우리가 설정 화면을 열어 줄 수 없다("설정"을 눌러도 창만 닫히던 것) → 확인 하나만
  const canOpenSettings = isWebViewEnvironment();

  const handleClose = () => {
    closeLocationPermissionModal();
  };

  const handleOpenSettings = () => {
    openAppSettings();
    closeLocationPermissionModal();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="위치 권한을 확인할 수 없어요"
      description={
        canOpenSettings
          ? "설정에서 위치 권한을 허용해 주세요."
          : "브라우저 설정에서 위치 권한을 허용해 주세요."
      }
      confirmText={canOpenSettings ? "취소" : "확인"}
      confirmVariant={canOpenSettings ? "outline" : "primary"}
      hideCancel={!canOpenSettings}
      cancelText="설정"
      cancelVariant="primary"
      onConfirm={handleClose}
      onCancel={handleOpenSettings}
      // RegionSelectSheet(z-sheet-top) 등 상위 오버레이 위에 표시
      zIndexClassName="z-permission"
    />
  );
}
