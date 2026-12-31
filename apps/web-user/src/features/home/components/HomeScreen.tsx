"use client";

/**
 * 손님 홈(2026-11-15 새 화면, 2026-11-28~29 운영자가 26개 검토로 고침, 12-06 맨 위 시안 4번, 12-13 검색창은 흰 판으로).
 * 맨 위 줄(왼쪽 끝 동네 · 알림, 흰 판 검색창이 지나가면 돋보기, 내릴 때 붙는 건 이 줄만) → 위 탭(홈 · 기본 · 주문 제작 · 당일픽업 · 디자인 모음, 글자 14)
 *   — 홈 탭에서는 두 줄 바탕이 지금 배너의 맨 위 색을 따라가고, 흰 판이 맨 위 줄에 닿을 만큼 내리면 맨 위 줄은 흰색
 *   (손님 앱 1.0.2부터는 앱 상태 표시줄도 맨 위 줄과 같은 색)
 * → [홈 탭] 배너(화면 끝까지, 아래 흰 판이 30px 겹침) → 흰 판에 검색창 · "요즘 뜨는" 띠(12-13, 순위가 있을 때만) · 카테고리 15칸
 *   (5칸 × 3줄, 위 20 · 검색창 44 · 6 · 띠 40 · 6 · 아이콘 · 아래 32 — 띠가 없으면 검색창과 아이콘 사이 24)
 *   → 회색 띠 → 어느 동네(명소 사진 두 줄, 누르면 그 동네 케이크 목록) → 이런 디자인(카드 줄 끝에 견적 카드)
 *   (어떤 날 칸은 12-13 운영자 "주석 처리해서 안 보이게" — 코드는 남겨 둠)
 *   → 바로 예약할 수 있는 케이크(3열 6개, 고른 동네로 거르고 없으면 칸을 그리지 않음).
 *   회색 띠는 흰 판 아래 하나뿐이고 칸 사이는 흰 여백 46(11-30 동네·어떤 날, 12-06 이런 디자인 위아래도 뺌)
 * → [다른 탭] 그 탭 목록(기본·주문 제작·당일픽업은 고른 동네로 거른 케이크, 디자인 모음은 디자인 전체)
 * → 회색 띠 → 운영사 정보(모든 탭, 웹·앱 모두). 배너는 서버가 미리 받아 넘기면(initialBanners) 첫 HTML에 그림이 들어간다(LCP).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BottomNav } from "@/apps/web-user/common/components/navigation/BottomNav";
import { BusinessInfoFooter } from "@/apps/web-user/common/components/layouts/BusinessInfoFooter";
import BannerSlider from "@/apps/web-user/features/home-banner/components/BannerSlider";
import { DesignMagazineSection } from "@/apps/web-user/features/design/components/DesignMagazineSection";
import { DesignSearchSection } from "@/apps/web-user/features/design/components/DesignListSections";
import type { SeasonKey } from "@/apps/web-user/common/constants/season.constant";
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
  // OccasionGrid — "어떤 날" 칸은 12-13부터 안 보임(아래 주석)
  QuoteEndCard,
  RegionTiles,
  ReserveCakeSection,
  SectionTitle,
} from "@/apps/web-user/features/home/components/HomeParts";
import { parseHexColor, toneOf } from "@/apps/web-user/features/home/utils/home-top-tone.util";
import { DEFAULT_STATUS_BAR, setAppStatusBar } from "@/apps/web-user/common/utils/webview.bridge";
import { HomeTrendBand } from "@/apps/web-user/features/search-trend/components/HomeTrendBand";
import { useSearchTrends } from "@/apps/web-user/features/search-trend/hooks/queries/useSearchTrends";
import type { SearchTrends } from "@/apps/web-user/features/search-trend/types/search-trend.type";
import { visibleTrendItems } from "@/apps/web-user/features/search-trend/utils/search-trend.util";
import { QuoteDraftCard } from "@/apps/web-user/features/quote/components/entry/QuoteDraftCard";

/** 상품·디자인을 보고 뒤로 오면 보던 탭 그대로(새로 들어오면 "홈") */
const HOME_TAB_KEY = "picake:homeTab";
const NO_DESIGN_FILTER: never[] = [];
/** 내릴 때 위에 붙는 맨 위 줄 높이(HomeTopBar h-[56px]) */
const TOP_BAR_HEIGHT = 56;

/**
 * 붙인 칸이 맨 위 줄 아래로 다 지나갔는지(내려서 맨 위 줄에 가려짐). 아직 아래에 있어 안 보이는 것은 지나가지 않은 것.
 * 칸이 사라지면(다른 탭) false
 */
function usePassedTopBar() {
  const [passed, setPassed] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const ref = useCallback((el: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!el) {
      setPassed(false);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) =>
        setPassed(!entry.isIntersecting && entry.boundingClientRect.top < TOP_BAR_HEIGHT),
      { rootMargin: `-${TOP_BAR_HEIGHT}px 0px 0px 0px`, threshold: 0 },
    );
    observer.observe(el);
    observerRef.current = observer;
  }, []);
  useEffect(() => () => observerRef.current?.disconnect(), []);
  return [passed, ref] as const;
}

const NO_SEASONS: SeasonKey[] = [];

export default function HomeScreen({
  initialBanners,
  initialTrends,
  seasons = NO_SEASONS,
}: {
  initialBanners?: HomeBanner[];
  /** 요즘 뜨는 검색어(서버가 미리 받아 띠가 첫 HTML에 들어간다 — 늦게 끼어들며 아이콘이 밀리지 않게) */
  initialTrends?: SearchTrends | null;
  /** 지금 철(season.constant). "어떤 날" 맨 앞 칸·카테고리 아이콘·디자인 카드가 따라 바뀐다. 서버가 날짜로 정해 넘긴다 */
  seasons?: SeasonKey[];
}) {
  // 뒤로 오면 보던 자리 그대로(새로 들어오면 맨 위부터)
  useScrollRestoration();
  // 홈 화면 노출
  useEffect(() => {
    trackEvent("view_home");
  }, []);

  const [tab, setTab] = useState<HomeTabName>("home");
  // 검색창 아래 "요즘 뜨는" 띠(12-13 운영자 34번). 순위가 없으면 띠도 사이도 없이 예전 그대로
  const { data: trends } = useSearchTrends(initialTrends);
  const trendItems = useMemo(() => visibleTrendItems(trends), [trends]);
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

  // 맨 위 줄·탭 바탕 = 지금 배너의 맨 위 색(서버가 계산). 첫 그림은 서버가 넘긴 첫 배너 색이라 서버 HTML과 같다
  const [bannerColor, setBannerColor] = useState(() =>
    parseHexColor(initialBanners?.[0]?.topColor),
  );
  // 흰 판 맨 위가 맨 위 줄(56) 아래로 지나가면 맨 위 줄은 흰색(배너가 다 지나감)
  const [pastBanner, sheetTopRef] = usePassedTopBar();
  // 흰 판 검색창이 맨 위 줄 아래로 지나가면 맨 위 줄에 돋보기(홈이 아닌 탭은 검색창이 없어 늘 보인다)
  const [searchPassed, searchBoxRef] = usePassedTopBar();
  const tabsBg = tab === "home" ? bannerColor : null;
  const topBg = pastBanner ? null : tabsBg;

  // 앱이면 상태 표시줄(시계 줄)도 맨 위 줄과 같은 색으로(손님 앱 1.0.2부터, 예전 앱은 그대로 흰색).
  // 홈을 떠나면 흰 바탕 + 검정 글자로 되돌린다
  useEffect(() => {
    if (topBg) setAppStatusBar(topBg, toneOf(topBg) === "dark" ? "light" : "dark");
    else setAppStatusBar(DEFAULT_STATUS_BAR.color, DEFAULT_STATUS_BAR.content);
  }, [topBg]);
  useEffect(() => () => setAppStatusBar(DEFAULT_STATUS_BAR.color, DEFAULT_STATUS_BAR.content), []);

  return (
    <div className="w-full pb-[110px]">
      <HomeTopBar
        bg={topBg}
        tone={topBg ? toneOf(topBg) : "white"}
        showSearchIcon={tab !== "home" || searchPassed}
      />
      <HomeTabs
        value={tab}
        onChange={chooseTab}
        bg={tabsBg}
        tone={tabsBg ? toneOf(tabsBg) : "white"}
      />
      <div role="tabpanel" id="home-tab-panel" aria-labelledby={`home-tab-${tab}`}>
        {tab === "home" ? (
          <>
            <BannerSlider
              initialBanners={initialBanners}
              onActiveChange={(banner) => setBannerColor(parseHexColor(banner.topColor))}
            />
            {/* 흰 판: 검색창(12-13 운영자 — 맨 위 줄에서 아이콘 위 예전 자리로) · 요즘 뜨는 띠 · 아이콘.
                위 20 · 검색창 44 · 24 · 아이콘 · 아래 32(11-29~12-06 이 자리에 검색창이 있을 때와 같음).
                띠가 있으면 검색창 · 6 · 띠 40 · 6 · 아이콘 — 띠 글자 위아래가 검색창·아이콘과 16씩 같게 떨어진다 */}
            <div className="relative z-10 -mt-[30px] rounded-t-4xl bg-white px-5 pb-[32px] pt-[20px] shadow-[0_-4px_32px_0_rgba(0,0,0,0.15)]">
              <div ref={sheetTopRef} aria-hidden className="absolute inset-x-0 top-0 h-px" />
              <div ref={searchBoxRef}>
                <HomeSearchBox />
              </div>
              {trendItems.length > 0 && <HomeTrendBand items={trendItems} />}
              <QuoteDraftCard
                className={trendItems.length > 0 ? "mb-[14px] mt-[6px]" : "mt-[20px]"}
              />
              <div className={trendItems.length > 0 ? "pt-[6px]" : "pt-[24px]"}>
                <CategoryTiles seasons={seasons} />
              </div>
            </div>
            <GrayBand />
            {/* 칸 사이는 띠 없이 흰 여백(캐치테이블처럼): 동네·어떤 날 11-30 운영자 1번, 이런 디자인 위아래 12-06 3번 */}
            <section className="pb-[18px] pt-[28px]">
              <SectionTitle title="어느 동네 케이크를 찾으세요?" />
              <RegionTiles />
            </section>
            {/* 어떤 날 칸: 12-13 운영자 "주석 처리해서 UI에서 안 보이게". 다시 넣으려면 이 주석과 위 import 주석을 푼다
            <section className="pb-[18px] pt-[28px]">
              <SectionTitle title="어떤 날 케이크가 필요하세요?" />
              <OccasionGrid seasons={seasons} />
            </section>
            */}
            {/* 제목은 주황 없이 검정(12-06 운영자) */}
            <DesignMagazineSection
              seasons={seasons}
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
