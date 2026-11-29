"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/apps/web-user/common/components/icons";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { navigateBack } from "@/apps/web-user/common/utils/navigate-back.util";
import { useAlarmUnreadCount } from "@/apps/web-user/features/alarm/hooks/queries/useAlarmUnreadCount";
import { isProduction } from "@/apps/web-user/common/utils/environment.util";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";

const showQaButton = !isProduction(process.env.NEXT_PUBLIC_NODE_ENV);

interface HeaderProps {
  variant?: "main" | "product" | "minimal" | "search" | "back-title";
  title?: string;
  /** `back-title`에서 뒤로 버튼 동작을 덮어쓸 때 사용 (미지정 시 `navigateBack`) */
  onBackClick?: () => void;
  /** 히스토리가 없을 때(딥링크 직진입 등) 이동할 경로. 미지정 시 홈(`/`) */
  backFallbackPath?: string;
}

/**
 * 동네 버튼(검색·main 머리줄). 이름·창은 앱 전체에 하나인 RegionController가 맡는다(홈 검색창 안 동네 버튼과 같은 값·같은 창).
 * 저장된 동네를 읽기 전에는 이름 대신 회색 막대("위치를 불러오는 중..."은 없앰, 2026-11-28 결정 2번 A)
 */
function LocationButton() {
  const label = useUserCurrentLocationStore((s) => s.regionLabel);
  const openRegionSheet = useUserCurrentLocationStore((s) => s.openRegionSheet);
  return (
    <button
      type="button"
      onClick={() => {
        trackEvent("engage_location_setting", { entry_point: "search" });
        openRegionSheet("search");
      }}
      aria-label={label ? `동네 고르기, 지금 ${label}` : "동네 고르기"}
      className="flex h-10 items-center justify-center"
    >
      <Icon name="location" width={20} height={20} className="text-primary" />
      {label ? (
        <span className="ml-1 font-bold text-gray-900">{label}</span>
      ) : (
        <span aria-hidden className="ml-1 h-[18px] w-[64px] rounded bg-gray-50" />
      )}
      <Icon name="arrow" width={20} height={20} className="rotate-180 text-gray-900" />
    </button>
  );
}

export default function Header({
  variant = "main",
  title,
  onBackClick,
  backFallbackPath = PATHS.HOME,
}: HeaderProps) {
  const router = useRouter();
  const { data: unreadAlarmCount = 0 } = useAlarmUnreadCount();

  // 알람 버튼 컴포넌트 (공통)
  const AlarmButton = () => {
    const badge =
      unreadAlarmCount > 0 ? (unreadAlarmCount > 99 ? "99+" : String(unreadAlarmCount)) : null;
    return (
      <Link
        href={PATHS.ALARM}
        className="relative flex items-center justify-center rounded-lg text-gray-900"
        aria-label={unreadAlarmCount > 0 ? `알람, 미읽음 ${unreadAlarmCount}건` : "알람"}
      >
        <Icon name="alarm" width={24} height={24} />
        {badge !== null && (
          <span className="absolute top-[1px] right-[1px] w-1 h-1 rounded-full bg-primary" />
        )}
      </Link>
    );
  };

  const handleBack = () => {
    if (onBackClick) {
      onBackClick();
      return;
    }

    navigateBack(router, { fallbackPath: backFallbackPath });
  };

  // 뒤로가기 + 타이틀
  if (variant === "back-title") {
    return (
      <header className="sticky top-0 z-50 bg-white px-5 relative flex items-center justify-center h-[52px]">
        <button
          onClick={handleBack}
          className="absolute left-5 flex items-center justify-center rounded-lg border-none bg-transparent text-gray-900 cursor-pointer"
          aria-label="뒤로가기"
        >
          <Icon name="chevronLeft" width={24} height={24} className="text-gray-900" />
        </button>
        {title && <h1 className="text-sm font-bold text-gray-900">{title}</h1>}
      </header>
    );
  }

  // 뒤로가기 + 장바구니
  if (variant === "product") {
    return (
      <header className="sticky top-0 z-50 bg-white px-5 flex justify-between items-center h-[52px]">
        <button
          onClick={handleBack}
          className="flex items-center justify-center rounded-lg border-none bg-transparent text-gray-900 cursor-pointer"
          aria-label="뒤로가기"
        >
          <Icon name="chevronLeft" width={24} height={24} className="text-gray-900" />
        </button>
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push(PATHS.SEARCH)}
            className="h-6 w-6 flex items-center justify-center"
            aria-label="검색"
          >
            <Icon name="search" width={24} height={24} />
          </button>
          <AlarmButton />
        </div>
      </header>
    );
  }

  // 헤더 없음
  if (variant === "minimal") {
    return null;
  }

  // 위치 + 알람 + 취소
  if (variant === "search") {
    return (
      <>
        <header className="sticky top-0 left-0 right-0 z-50 bg-white max-w-[638px] mx-auto px-5 flex justify-between items-center h-[46px]">
          <LocationButton />
          <button onClick={handleBack} className="text-sm font-bold text-gray-500 underline">
            닫기
          </button>
        </header>
      </>
    );
  }

  // 위치 + 알람
  return (
    <>
      <header className="sticky top-0 left-0 right-0 z-50 bg-white max-w-[638px] mx-auto px-5 flex justify-between items-center h-[52px]">
        {/* 위치 */}
        <LocationButton />

        {/* 우측 메뉴 */}
        <div className="flex items-center gap-4">
          {showQaButton && (
            <Link
              href={PATHS.QA}
              className="px-3 py-1.5 text-xs font-bold text-yellow-400 bg-yellow-400/10 border border-yellow-400/30 rounded-lg"
            >
              QA
            </Link>
          )}
          <AlarmButton />
        </div>
      </header>
    </>
  );
}
