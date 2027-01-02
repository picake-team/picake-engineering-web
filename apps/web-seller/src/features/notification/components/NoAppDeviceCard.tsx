/**
 * 홈 "지금은 카카오톡으로 알려 드려요": 앱에서 알림을 받는 기기가 하나도 없는 사장님께, 브라우저로 들어왔을 때만(휴대폰·PC).
 * 앱이 없으면 새 예약·입금 완료가 알림톡으로 가고(밤에는 아침까지 미룸) 문의는 더 늦게 가서, 앱을 권한다(2027-01-02 카카오 승인).
 * 주문 알림을 끈 스토어에는 서버가 알림톡을 보내지 않으므로 이 칸도 보이지 않는다.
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
  if (data?.appDeviceCount !== 0 || !data.orderNotificationsEnabled) return null;
  if (isSellerAppWebView() || isActAsMode()) return null;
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
        <span className="text-body font-semibold text-ink-900">
          지금은 카카오톡으로 알려 드려요
        </span>
        <span className="text-balance text-caption text-ink-600">
          {desktop
            ? "휴대폰 카메라로 찍어 사장님 앱을 받으면 예약·문의를 더 빨리 알 수 있어요"
            : "앱을 받으면 예약·문의를 더 빨리 알 수 있어요"}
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
