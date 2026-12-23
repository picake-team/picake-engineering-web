"use client";

import { useState } from "react";
import { Toggle } from "@/apps/web-user/common/components/inputs/Toggle";
import { Toast } from "@/apps/web-user/common/components/toast/Toast";
import { useNotificationPreferences } from "@/apps/web-user/features/mypage/hooks/queries/useNotificationPreferences";
import { useUpdateNotificationPreferences } from "@/apps/web-user/features/mypage/hooks/mutations/useUpdateNotificationPreferences";

interface NotificationRowProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function NotificationRow({ label, checked, onChange }: NotificationRowProps) {
  return (
    <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
      <span className="text-sm font-bold text-gray-900">{label}</span>
      <Toggle checked={checked} onChange={onChange} ariaLabel={label} />
    </div>
  );
}

export default function SettingNotificationPage() {
  const { data } = useNotificationPreferences();
  const { mutate: updatePreferences } = useUpdateNotificationPreferences();

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const pushEnabled = data?.pushNotificationsEnabled ?? true;

  const handlePushToggle = (next: boolean) => {
    // 바뀐 뒤에 알린다 — 누르자마자 띄우면 실패해도 "껐어요"와 "변경 실패"가 같이 떴다(12-23 검토)
    updatePreferences(
      { pushNotificationsEnabled: next },
      { onSuccess: () => setToastMessage(next ? "푸시 알림을 켰어요" : "푸시 알림을 껐어요") },
    );
  };

  return (
    <div className="pt-3">
      <NotificationRow label="푸시 알림" checked={pushEnabled} onChange={handlePushToggle} />

      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  );
}
