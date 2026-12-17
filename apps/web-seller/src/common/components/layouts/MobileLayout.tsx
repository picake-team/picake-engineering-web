import { Suspense, useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { ROUTES } from "@/apps/web-seller/common/constants/route-paths.constant";
import { DemoStoreBand } from "@/apps/web-seller/features/store/components/DemoStoreBand";
import { useMissingStore } from "@/apps/web-seller/features/store/hooks/useMissingStore";
import { rememberLastStoreId } from "@/apps/web-seller/common/utils/last-store.util";
import { isActAsMode } from "@/apps/web-seller/common/utils/act-as.util";
import { SellerNotificationScope } from "@/apps/web-seller/features/notification/components/providers/SellerNotificationProvider";

/** 휴대폰 화면이 열리는 동안 잠깐 보이는 빈 화면(위쪽 줄 높이만큼 비움) */
function MobileScreenLoading() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-column flex-col bg-white pt-[var(--band-safe-top,env(safe-area-inset-top))]">
      <div className="h-12" />
      <div className="flex flex-col gap-3 px-5 pt-4" aria-busy="true" aria-label="불러오는 중">
        <span className="block h-6 w-1/3 animate-pulse rounded-check bg-ink-50" />
        <span className="block h-24 w-full animate-pulse rounded-card bg-ink-50" />
        <span className="block h-24 w-full animate-pulse rounded-card bg-ink-50" />
      </div>
    </div>
  );
}

/**
 * 휴대폰 화면(판매자 앱 I-48)의 바깥 틀. 화면마다 `AppScreen`으로 위쪽 줄·아래 탭을 그리고,
 * 여기서는 PC 틀(DesktopLayout)과 같은 스토어 알림(실시간 알림·소리)과 예시 스토어 맨 위 칸만 붙인다.
 * 주소의 스토어가 내 목록에 없으면(지운 예시 스토어로 뒤로 가기) 첫 화면으로 보낸다.
 */
export function MobileLayout() {
  const { pathname } = useLocation();
  const storeId = pathname.match(/^\/stores\/([^/]+)/)?.[1];
  useEffect(() => {
    // 운영자 대신 입력 중(기획 I-41)에는 운영자 브라우저에 사장님 스토어를 기억하지 않는다
    if (storeId && !isActAsMode()) rememberLastStoreId(storeId);
  }, [storeId]);
  const missing = useMissingStore(storeId);
  if (missing) return <Navigate to={ROUTES.ROOT} replace />;
  return (
    <SellerNotificationScope>
      <DemoStoreBand storeId={storeId} />
      <div className="min-h-dvh bg-white">
        <Suspense fallback={<MobileScreenLoading />}>
          <Outlet />
        </Suspense>
      </div>
    </SellerNotificationScope>
  );
}
