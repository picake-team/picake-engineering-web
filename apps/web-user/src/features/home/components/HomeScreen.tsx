"use client";

/**
 * 손님 홈(2026-11-15 새 화면, 2026-11-28~29 운영자가 26개 검토로 고침).
 * 맨 위 줄(로고·알림, 내릴 때 붙는 건 이 줄만) → 위 탭(홈 · 기본 · 주문 제작 · 당일픽업 · 디자인 모음, 글자만)
 * → [홈 탭] 배너(화면 끝까지, 아래 흰 판이 30px 겹침) → 흰 판에 검색창(왼쪽 동네 │ 검색)·카테고리 15칸(5칸 × 3줄)
 *   → 회색 띠 → 어느 동네(명소 사진 두 줄, 누르면 그 동네 케이크 목록) → 어떤 날 → 이런 디자인(카드 줄 끝에 견적 카드)
 *   → 바로 예약할 수 있는 케이크(3열 6개, 고른 동네로 거르고 없으면 칸을 그리지 않음).
 *   회색 띠는 흰 판 아래 하나뿐이고 칸 사이는 흰 여백 46(11-30 동네·어떤 날, 12-06 이런 디자인 위아래도 뺌)
 * → [다른 탭] 그 탭 목록(기본·주문 제작·당일픽업은 고른 동네로 거른 케이크, 디자인 모음은 디자인 전체)
 * → 회색 띠 → 운영사 정보(모든 탭, 웹·앱 모두). 배너는 서버가 미리 받아 넘기면(initialBanners) 첫 HTML에 그림이 들어간다(LCP).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { BottomNav } from "@/apps/web-user/common/components/navigation/BottomNav";
import { BusinessInfoFooter } from "@/apps/web-user/common/components/layouts/BusinessInfoFooter";
import BannerSlider from "@/apps/web-user/features/home-banner/components/BannerSlider";
import { DesignMagazineSection } from "@/apps/web-user/features/design/components/DesignMagazineSection";
import { DesignSearchSection } from "@/apps/web-user/features/design/components/DesignListSections";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import {
  cameBackRecently,
  useScrollRestoration,
} from "@/apps/web-user/common/hooks/useScrollRestoration";
import type { HomeTabName } from "@/apps/web-user/common/types/analytics.type";
import type { HomeBanner } from "@/apps/web-user/features/home-banner/types/home-banner.type";
import {
  CategoryTiles,
  GrayBand,
  HOME_TABS,
  HomeSearchBox,
  HomeTabProductGrid,
  HomeTabs,
  HomeTopBar,
  OccasionGrid,
  QuoteEndCard,
  RegionTiles,
  ReserveCakeSection,
  SectionTitle,
} from "@/apps/web-user/features/home/components/HomeParts";

/** 상품·디자인을 보고 뒤로 오면 보던 탭 그대로(새로 들어오면 "홈") */
const HOME_TAB_KEY = "picake:homeTab";
const NO_DESIGN_FILTER: never[] = [];

export default function HomeScreen({
  initialBanners,
  magazineIds = [],
  showSeason = false,
}: {
  initialBanners?: HomeBanner[];
  magazineIds?: string[];
  /** "어떤 날" 시즌 칸·크리스마스 아이콘을 보일지(11/1~12/25). 서버가 날짜로 정해 넘긴다(매거진과 같게) */
  showSeason?: boolean;
}) {
  // 뒤로 오면 보던 자리 그대로(새로 들어오면 맨 위부터)
  useScrollRestoration();
  // 홈 화면 노출
  useEffect(() => {
    trackEvent("view_home");
  }, []);

  const [tab, setTab] = useState<HomeTabName>("home");
  // 첫 그림은 서버와 같게 "홈", 붙은 뒤 뒤로 온 경우만 보던 탭으로
  useEffect(() => {
    try {
      // 새로 들어오면(아래 메뉴 "홈" 등) 홈 탭부터 — 저장값도 지워야 이 화면에서 갔다가 뒤로 올 때 옛 탭이 안 열린다
      if (!cameBackRecently()) {
        sessionStorage.setItem(HOME_TAB_KEY, "home");
        return;
      }
      const saved = sessionStorage.getItem(HOME_TAB_KEY);
      if (saved && HOME_TABS.some((t) => t.key === saved)) setTab(saved as HomeTabName);
    } catch {
      /* 저장소를 못 쓰면 홈 탭 */
    }
  }, []);
  const chooseTab = (next: HomeTabName) => {
    if (next === tab) return;
    trackEvent("engage_home_tab", { tab_name: next });
    setTab(next);
    try {
      sessionStorage.setItem(HOME_TAB_KEY, next);
    } catch {
      /* 저장소를 못 써도 이번 화면에서는 바뀐다 */
    }
  };

  // 흰 판의 검색창이 맨 위 줄 아래로 지나가면 맨 위 줄에 검색 아이콘을 보인다(홈이 아닌 탭은 검색창이 없어 늘 보인다)
  const [isSearchVisible, setIsSearchVisible] = useState(true);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const searchRef = useCallback((el: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsSearchVisible(entry.isIntersecting),
      { rootMargin: "-56px 0px 0px 0px", threshold: 0 },
    );
    observer.observe(el);
    observerRef.current = observer;
  }, []);
  useEffect(() => () => observerRef.current?.disconnect(), []);

  return (
    <div className="w-full pb-[110px]">
      <HomeTopBar showSearchIcon={tab !== "home" || !isSearchVisible} />
      <HomeTabs value={tab} onChange={chooseTab} />
      <div role="tabpanel" id="home-tab-panel" aria-labelledby={`home-tab-${tab}`}>
        {tab === "home" ? (
          <>
            <BannerSlider initialBanners={initialBanners} />
            <div className="relative z-10 -mt-[30px] rounded-t-4xl bg-white px-5 pb-[32px] pt-[20px] shadow-[0_-4px_32px_0_rgba(0,0,0,0.15)]">
              <div ref={searchRef}>
                <HomeSearchBox />
              </div>
              <div className="pt-[24px]">
                <CategoryTiles showSeason={showSeason} />
              </div>
            </div>
            <GrayBand />
            {/* 칸 사이는 띠 없이 흰 여백(캐치테이블처럼): 동네·어떤 날 11-30 운영자 1번, 이런 디자인 위아래 12-06 3번 */}
            <section className="pb-[18px] pt-[28px]">
              <SectionTitle accent="어느 동네" rest=" 케이크를 찾으세요?" />
              <RegionTiles />
            </section>
            <section className="pb-[18px] pt-[28px]">
              <SectionTitle accent="어떤 날" rest=" 케이크가 필요하세요?" />
              <OccasionGrid showSeason={showSeason} />
            </section>
            {/* 제목은 주황 없이 검정(12-06 운영자) */}
            <DesignMagazineSection
              designIds={magazineIds}
              title="이런 디자인은 어떠세요?"
              tail={<QuoteEndCard />}
            />
            {/* 점 아래 4 + 42 = 다음 제목까지 46. 고른 동네에 바로 예약 케이크가 없으면 칸·여백 모두 없음 */}
            <ReserveCakeSection className="pt-[42px]" />
          </>
        ) : tab === "design" ? (
          <div className="px-5 pb-10 pt-4">
            <DesignSearchSection categories={NO_DESIGN_FILTER} search="" from="home" />
          </div>
        ) : (
          <HomeTabProductGrid kind={tab} />
        )}
      </div>
      <GrayBand className="mt-[32px]" />
      <BusinessInfoFooter className="pt-[24px]" />
      <BottomNav />
    </div>
  );
}
