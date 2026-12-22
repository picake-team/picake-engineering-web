import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/apps/web-seller/common/constants/route-paths.constant";
import { usePushPermissionStore } from "@/apps/web-seller/common/store/push-permission.store";
import { isSellerAppWebView } from "@/apps/web-seller/common/utils/webview.bridge";
import {
  hasSeenWelcome,
  shouldOpenWelcome,
} from "@/apps/web-seller/features/notification/utils/welcome.util";

/**
 * 앱에서 처음이면(알림을 아직 묻지 않았고 안내를 안 봤으면) 처음 사용 안내(SC-69)로 보낸다. 사장님 앱은 스스로 알림을
 * 묻지 않고 이 안내가 묻는다(앱 약속 bridge-contract).
 *
 * 휴대폰 홈과 PC 홈이 같이 쓴다. 아이패드·큰 태블릿 앱은 홈이 PC 화면이라, PC 홈에 없을 때는 한 번도 묻지 않아
 * 새 예약 알림이 오지 않았다(12-23 검토). 안내 화면은 앱 안이면 넓어도 휴대폰 화면으로 그린다(paths `screenFor`).
 */
export function useWelcomeRedirect(storeId: string, store: { isDemo?: boolean } | undefined) {
  const navigate = useNavigate();
  const pushStatus = usePushPermissionStore((st) => st.status);
  const storeLoaded = !!store;
  const isDemo = store?.isDemo === true;
  useEffect(() => {
    const open = shouldOpenWelcome({
      storeLoaded,
      isDemo,
      inApp: isSellerAppWebView(),
      pushStatus,
      seen: hasSeenWelcome(),
    });
    if (open) navigate(ROUTES.STORE_DETAIL_WELCOME(storeId), { replace: true });
  }, [storeLoaded, isDemo, pushStatus, storeId, navigate]);
}
