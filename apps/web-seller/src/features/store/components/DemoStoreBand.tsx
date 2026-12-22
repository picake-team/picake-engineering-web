/**
 * 예시 스토어 맨 위 떠 있는 칸(2026-12-17, 시안 2차 5번): "예시 스토어예요 · 만들면 진짜 예약을 받아요 · [내 스토어 만들기]".
 *
 * 가입한 사장님이 스토어를 만들기 전에 먼저 둘러보는 예시 스토어(`isDemo`)의 화면에만 그린다. 휴대폰·PC 같은 모양이고,
 * 화면을 내려도 맨 위에 남는다. 칸 높이만큼 화면을 내린다(운영자 대신 입력 띠와 같은 `--act-as-band`, globals.css·위쪽 줄·
 * 알림 배너·PC 메뉴가 씀). 띠가 상태 표시줄 자리까지 덮으므로 위쪽 줄은 그 여백을 다시 두지 않는다(`--band-safe-top`).
 * 운영자 대신 입력 중에는 그리지 않는다(서버도 예시 스토어 대신 입력을 막는다).
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/apps/web-seller/common/ui/Button";
import { ROUTES } from "@/apps/web-seller/common/constants/route-paths.constant";
import { isActAsMode } from "@/apps/web-seller/common/utils/act-as.util";
import {
  currentSellerSurface,
  trackSellerEvent,
} from "@/apps/web-seller/common/utils/analytics.util";
import { useMyStores } from "@/apps/web-seller/features/store/hooks/queries/useMyStores";
import { storeQueryKeys } from "@/apps/web-seller/features/store/constants/storeQueryKeys.constant";

function DemoStoreBandBar() {
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);

  // 칸 높이(상태 표시줄 여백 포함)만큼 화면을 내린다. 좁은 폭에서 글이 두 줄이 되거나 글자를 키워도 맞게 잰다
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const apply = () => root.style.setProperty("--act-as-band", `${el.offsetHeight}px`);
    apply();
    root.style.setProperty("--band-safe-top", "0px");
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--act-as-band");
      root.style.removeProperty("--band-safe-top");
    };
  }, []);

  // 다른 기기(PC 등)에서 스토어를 만들면 이 예시 스토어는 지워진다. 앱·탭으로 돌아올 때 목록을 새로 받아
  // 지워졌으면 첫 화면(새 스토어)으로 옮긴다(MobileLayout·DesktopLayout의 useMissingStore)
  const queryClient = useQueryClient();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void queryClient.invalidateQueries({ queryKey: storeQueryKeys.lists() });
      }
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [queryClient]);

  const create = () => {
    trackSellerEvent("engage_store_create", { from: "demo_band", surface: currentSellerSurface() });
    navigate(ROUTES.STORE_CREATE);
  };

  return (
    <div
      ref={ref}
      role="region"
      aria-label="예시 스토어"
      className="fixed inset-x-0 top-0 z-[70] bg-white pt-[env(safe-area-inset-top)] font-app print:hidden"
    >
      {/* PC는 왼쪽 메뉴를 뺀 본문 가운데(--shell-left) */}
      <div className="pl-[var(--shell-left,0px)]">
        <div className="mx-auto w-full max-w-column px-3 pb-2 pt-2.5">
          <div className="flex items-center gap-2.5 rounded-control border border-ink-200 bg-white py-2 pl-3.5 pr-2 shadow-banner">
            <div className="flex min-w-0 flex-col break-keep">
              <span className="text-sub font-bold text-ink-900">예시 스토어예요</span>
              <span className="text-caption text-ink-600">만들면 진짜 예약을 받아요</span>
            </div>
            <Button size="md" className="ml-auto shrink-0" onClick={create}>
              내 스토어 만들기
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 지금 연 스토어(`storeId`)가 예시 스토어면 맨 위 칸을 그린다 */
export function DemoStoreBand({ storeId }: { storeId: string | undefined }) {
  const { stores } = useMyStores();
  if (!storeId || isActAsMode()) return null;
  const store = stores.find((s) => s.id === storeId);
  if (!store?.isDemo) return null;
  return <DemoStoreBandBar />;
}
