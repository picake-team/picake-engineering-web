/**
 * 홈 "휴대폰으로 알림이 안 가요": 앱에서 알림을 받는 기기가 하나도 없는 사장님께, 브라우저로 들어왔을 때만(휴대폰·PC).
 * 사장님 쪽 예약 알림은 앱과 열어 둔 화면으로만 가서, 웹만 쓰면 예약이 들어와도 모른다(2027-01-02).
 * 앱에서 로그인하면 기기가 생겨 저절로 사라진다. PC는 QR, 휴대폰은 버튼.
 */
import qrSellerApp from "@/apps/web-seller/assets/images/qr-seller-app.svg";
import { Icon } from "@/apps/web-seller/common/ui/icons";
import { useIsDesktopShell } from "@/apps/web-seller/common/ui/shell";
import { SELLER_APP_DOWNLOAD_URL } from "@/apps/web-seller/common/constants/seller-intro.constant";
import { isActAsMode } from "@/apps/web-seller/common/utils/act-as.util";
import { isSellerAppWebView } from "@/apps/web-seller/common/utils/webview.bridge";
import { useNotificationPreferences } from "@/apps/web-seller/features/notification/hooks/queries/useNotificationQuery";

export function NoAppDeviceCard({ storeId }: { storeId: string }) {
  const desktop = useIsDesktopShell();
  const { data } = useNotificationPreferences(storeId);
  // 수를 모르면(옛 서버·불러오는 중) 보이지 않는다
  if (data?.appDeviceCount !== 0 || isSellerAppWebView() || isActAsMode()) return null;
  return (
    <div
      className={
        desktop
          ? "flex items-center gap-3 rounded-card border border-ink-100 px-5 py-4"
          : "flex items-center gap-3 rounded-card border border-ink-100 px-4 py-3"
      }
    >
      <span className="shrink-0 text-brand">
        <Icon name="bell" size={22} strokeWidth={2} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-body font-semibold text-ink-900">휴대폰으로 알림이 안 가요</span>
        <span className="text-caption text-ink-600">
          {desktop
            ? "휴대폰 카메라로 찍어 사장님 앱을 받고 로그인하면 새 예약을 바로 알려 드려요"
            : "새 예약을 놓칠 수 있어요"}
        </span>
      </span>
      {desktop ? (
        <img src={qrSellerApp} alt="사장님 앱 받기 QR" className="size-24 shrink-0" />
      ) : (
        <a
          href={SELLER_APP_DOWNLOAD_URL}
          target="_blank"
          rel="noopener"
          className="press inline-flex h-10 shrink-0 items-center rounded-control bg-brand px-4 text-sub font-bold text-white"
        >
          앱 받기
        </a>
      )}
    </div>
  );
}
