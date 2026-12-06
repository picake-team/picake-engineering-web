"use client";

/**
 * 손님 홈의 칸들(2026-11-15 운영자가 칸마다 고른 모양, 시안 모음 아티팩트에서 고름).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/apps/web-user/common/components/icons";
import { cn } from "@/apps/web-user/common/lib/utils";
import { isProduction } from "@/apps/web-user/common/utils/environment.util";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { useDragScroll } from "@/apps/web-user/common/hooks/useDragScroll";
import { FadeInImage } from "@/apps/web-user/common/components/motion/FadeInImage";
import CakeListSlider from "@/apps/web-user/common/components/sliders/CakeListSlider";
import { LoadErrorState } from "@/apps/web-user/common/components/fallbacks/LoadErrorState";
import { Skeleton, SkeletonText } from "@/apps/web-user/common/components/skeleton";
import { useInfiniteScroll } from "@/apps/web-user/common/hooks/useInfiniteScroll";
import { useRegionFilter } from "@/apps/web-user/common/hooks/useRegionFilter";
import { flattenAndDeduplicateInfiniteData } from "@/apps/web-user/common/utils/pagination.util";
import { primeSoftKeyboard } from "@/apps/web-user/common/utils/soft-keyboard.util";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { RegionEmptyState } from "@/apps/web-user/common/components/region/RegionEmptyState";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import type { HomeTabName } from "@/apps/web-user/common/types/analytics.type";
import { CakeListItem } from "@/apps/web-user/features/product/components/cards/CakeListItem";
import { useStoreRegions } from "@/apps/web-user/features/store/hooks/queries/useStoreRegions";
import { useAlarmUnreadCount } from "@/apps/web-user/features/alarm/hooks/queries/useAlarmUnreadCount";
import { designImageSrc, getDesign } from "@/apps/web-user/features/design/utils/design.util";
import { buildQuoteNewHref } from "@/apps/web-user/features/quote/components/entry/QuoteEntry";
import { useProductList } from "@/apps/web-user/features/product/hooks/queries/useProductList";
import {
  ProductCategoryType as C,
  ProductType,
  SortBy,
  type Product,
  type ProductListQueryParams,
} from "@/apps/web-user/features/product/types/product.type";
import { PRODUCT_CATEGORY_LABEL } from "@/apps/web-user/features/product/constants/product-category.constant";
import {
  buildCategorySearchHref,
  buildSizeSearchHref,
} from "@/apps/web-user/features/search/utils/search-category.util";

const productHref = (id: string) => `${PATHS.PRODUCT.DETAIL(id)}?entry_point=home`;
/** 테스트 서버(staging·로컬)에서만 QA 화면 입구를 둔다(앱 안에는 주소창이 없어서) */
const showQaButton = !isProduction(process.env.NEXT_PUBLIC_NODE_ENV);

/** 칸 사이를 나누는 회색 띠(배민·파리바게뜨처럼 화면 끝까지) */
export function GrayBand({ className }: { className?: string }) {
  return <div aria-hidden className={cn("h-2 bg-gray-50", className)} />;
}

/** 칸 제목: 앞 말만 주황("어떤 날 케이크가 필요하세요?") */
export function SectionTitle({
  accent,
  rest,
  right,
}: {
  /** 앞 말만 주황(없으면 제목 전체 검정 — 바로 예약 칸, 12-06 운영자) */
  accent?: string;
  rest: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3 px-5 pb-[14px]">
      <h2 className="min-w-0 text-xl font-bold leading-[28px] text-gray-900">
        {accent && <span className="text-primary">{accent}</span>}
        {rest}
      </h2>
      {right}
    </div>
  );
}

/**
 * 맨 위 줄: 로고 · 알림. 내릴 때 위에 붙는 건 이 줄만(2026-11-28 결정 26번).
 * 검색창은 배너 아래 흰 판에 있고, 그 검색창이 화면 위로 지나가면(또는 홈이 아닌 탭이면) 여기 검색 아이콘이 나온다
 */
export function HomeTopBar({ showSearchIcon = false }: { showSearchIcon?: boolean }) {
  const router = useRouter();
  const { data: unread = 0 } = useAlarmUnreadCount();
  return (
    <header className="sticky top-0 z-50 flex h-[56px] items-center gap-4 bg-white px-5">
      <span role="img" aria-label="픽케이크" className="shrink-0">
        <Icon name="logoPicake" width={30} height={30} />
      </span>
      <span className="flex-1" />
      {showQaButton && (
        <Link
          href={PATHS.QA}
          className="rounded-lg border border-yellow-400/30 bg-yellow-400/10 px-3 py-1.5 text-xs font-bold text-yellow-400"
        >
          QA
        </Link>
      )}
      {showSearchIcon && (
        // 홈이 아닌 탭에서는 이것이 유일한 검색 입구라 흰 판 검색창과 같게(누른 순간 키보드를 미리 띄움)
        <button
          type="button"
          aria-label="검색"
          onClick={() => {
            trackEvent("engage_search_bar");
            primeSoftKeyboard();
            router.push(PATHS.SEARCH);
          }}
          className="flex h-6 w-6 shrink-0 items-center justify-center text-gray-900"
        >
          <Icon name="search" width={24} height={24} />
        </button>
      )}
      <Link
        href={PATHS.ALARM}
        className="relative flex shrink-0 items-center justify-center text-gray-900"
        aria-label={unread > 0 ? `알람, 미읽음 ${unread}건` : "알람"}
      >
        <Icon name="alarm" width={24} height={24} />
        {unread > 0 && (
          <span className="absolute right-[1px] top-[1px] h-1 w-1 rounded-full bg-primary" />
        )}
      </Link>
    </header>
  );
}

type Tile = { key: string; label: string; icon: string; href: string; isNew?: boolean };
const ICONS = "/images/contents";
const categoryTile = (value: C, icon: string, label = PRODUCT_CATEGORY_LABEL[value]): Tile => ({
  key: value,
  label,
  icon: `${ICONS}/${icon}`,
  href: buildCategorySearchHref(value, undefined, "home_icon"),
});
const sizeTile = (size: string, icon: string): Tile => ({
  key: `size-${size}`,
  label: size,
  icon: `${ICONS}/${icon}`,
  href: buildSizeSearchHref(size, "home_icon"),
});

/**
 * 카테고리 15칸(2026-11-28 결정 9번, 11-29 아이콘은 지금 앱 그림·칸 48px): 5칸 × 3줄, 줄마다 글·그림 / 장식 / 모양·크기.
 * 크리스마스는 철에만(11/1~12/25, 서버가 정해 넘김) 맨 앞에 "N"과 함께 — 12/26부터 14칸(마지막 줄 4칸).
 * 당일픽업·주문 제작은 위 탭에 있어 아이콘에서 뺐다(예전 "오늘 바로 가져갈 수 있어요" 줄도 없앰).
 * 숫자·생화는 새 카테고리(서버 backend #195), 그림은 지금 앱 그림과 같은 세 색·모양으로 새로 그림(트리만 초록)
 */
const SEASON_TILE: Tile = {
  ...categoryTile(C.SEASON, "category-christmas.svg", "크리스마스"),
  isNew: true,
};
const CATEGORY_TILES: Tile[] = [
  categoryTile(C.LETTERING, "category-lettering.svg"),
  categoryTile(C.NUMBER, "category-number.svg"),
  categoryTile(C.DRAWING, "category-drawing.svg"),
  categoryTile(C.PHOTO, "category-photo.svg"),
  categoryTile(C.FLOWER, "category-flower.svg"),
  categoryTile(C.FRESH_FLOWER, "category-fresh-flower.svg"),
  categoryTile(C.FRUIT, "category-fruit.svg"),
  categoryTile(C.HEART, "category-heart.svg"),
  categoryTile(C.RIBBON, "category-ribbon.svg"),
  categoryTile(C.CHARACTER, "category-character.svg"),
  categoryTile(C.TWO_TIER, "category-two-tier.svg"),
  categoryTile(C.SIMPLE, "category-simple.svg"),
  sizeTile("도시락", "category-lunchbox.svg"),
  sizeTile("미니", "category-mini.svg"),
];

/** 회색 둥근 칸(48px, 앱 회색 gray-50) 안의 그림 28px */
function TileIcon({ icon }: { icon: string }) {
  return (
    <span className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-gray-50">
      <Image
        src={icon}
        alt=""
        width={28}
        height={28}
        className="h-[28px] w-[28px] object-contain mix-blend-multiply"
      />
    </span>
  );
}

export function CategoryTiles({ showSeason }: { showSeason: boolean }) {
  const tiles = showSeason ? [SEASON_TILE, ...CATEGORY_TILES] : CATEGORY_TILES;
  return (
    <nav aria-label="카테고리">
      <div className="grid grid-cols-5 gap-y-[14px]">
        {tiles.map(({ key, label, icon, href, isNew }) => (
          <Link
            key={key}
            href={href}
            aria-label={isNew ? `${label}, 새로 생김` : undefined}
            className="press flex min-w-0 flex-col items-center gap-[6px]"
          >
            <span className="relative">
              <TileIcon icon={icon} />
              {isNew && (
                // "N"은 진한 주황(디자인 기준 "표시는 연한 주황"의 예외, 2026-11-28 결정 13번)
                <span
                  aria-hidden
                  className="absolute -right-[6px] -top-[4px] flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-primary px-[4px] text-[10.5px] font-extrabold leading-none text-white ring-2 ring-white"
                >
                  N
                </span>
              )}
            </span>
            <span className="whitespace-nowrap text-xs text-gray-700">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

/**
 * 홈 흰 판 맨 위 검색창(2026-11-29 결정 "4번"): 왼쪽 동네 버튼 │ 오른쪽 검색. 한 칸 모양이지만 누르는 곳은 둘.
 * 동네는 앱 검색 화면 동네 버튼과 같은 모양·같은 창(RegionController). 높이 44(누르는 곳 둘이라 손가락 칸),
 * 핀·▾ 16, 이름 14 굵게(길면 칸의 절반까지 …), 나눔선 14, 검색 글자 14 한 줄(좁으면 …), 돋보기 18은 오른쪽 끝
 * (11-29 결정 "다": 왼쪽 = 동네, 오른쪽 = 검색. 내리면 맨 위 줄에 나오는 돋보기와도 같은 쪽)
 */
export function HomeSearchBox() {
  const router = useRouter();
  const label = useUserCurrentLocationStore((s) => s.regionLabel);
  const openRegionSheet = useUserCurrentLocationStore((s) => s.openRegionSheet);
  return (
    <div className="flex h-11 w-full items-center rounded-full border border-gray-100 bg-white shadow-[0px_3px_10px_0px_rgba(0,0,0,0.04)]">
      <button
        type="button"
        onClick={() => {
          trackEvent("engage_location_setting", { entry_point: "home" });
          openRegionSheet("home");
        }}
        aria-label={label ? `동네 고르기, 지금 ${label}` : "동네 고르기"}
        className="flex h-full min-w-0 max-w-[46%] shrink-0 items-center gap-[2px] rounded-l-full pl-4 pr-2"
      >
        <Icon name="location" width={16} height={16} className="shrink-0 text-primary" />
        {label ? (
          <span className="min-w-0 truncate text-sm font-bold text-gray-900">{label}</span>
        ) : (
          <span aria-hidden className="h-[14px] w-[52px] rounded bg-gray-50" />
        )}
        <Icon name="arrow" width={16} height={16} className="shrink-0 rotate-180 text-gray-900" />
      </button>
      <span aria-hidden className="h-[14px] w-px shrink-0 bg-gray-100" />
      <button
        type="button"
        onClick={() => {
          trackEvent("engage_search_bar");
          // 검색 페이지에 도착하자마자 키보드가 올라오도록, 누른 순간에 미리 띄워 둔다
          primeSoftKeyboard();
          router.push(PATHS.SEARCH);
        }}
        className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-r-full pl-3 pr-4 text-left"
      >
        <span className="min-w-0 flex-1 truncate text-sm text-gray-400">
          어떤 케이크를 찾으시나요?
        </span>
        <Icon name="search" width={18} height={18} className="shrink-0 text-gray-800" />
      </button>
    </div>
  );
}

/** 홈 위 탭(2026-11-28 결정 9번): 홈 · 기본 · 주문 제작 · 당일픽업 · 디자인 모음(글자만). 누르면 홈 안에서 아래만 바뀐다 */
export const HOME_TABS: { key: HomeTabName; label: string }[] = [
  { key: "home", label: "홈" },
  { key: "basic", label: "기본" },
  { key: "custom", label: "주문 제작" },
  { key: "same_day_pickup", label: "당일픽업" },
  { key: "design", label: "디자인 모음" },
];

export function HomeTabs({
  value,
  onChange,
}: {
  value: HomeTabName;
  onChange: (next: HomeTabName) => void;
}) {
  // 고른 탭이 화면 밖(글씨를 키운 기기에서 넘친 "디자인 모음")이면 옆으로 밀어 다 보이게(위아래로는 움직이지 않는다)
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`#home-tab-${value}`);
    if (!list || !el) return;
    const left = el.offsetLeft - 20;
    const right = el.offsetLeft + el.offsetWidth + 20 - list.clientWidth;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    if (list.scrollLeft > left) list.scrollTo({ left, behavior });
    else if (list.scrollLeft < right) list.scrollTo({ left: right, behavior });
  }, [value]);
  return (
    // 양끝 맞춤(11-30 운영자 2번): 첫 탭은 왼쪽 20, 끝 탭은 오른쪽 20에 닿고 사이를 똑같이 나눈다.
    // 사이는 최소 12라 글자 합 229 + 48 + 40 = 317 → 320 폭에서도 한 줄. 글씨를 키운 기기처럼 넘칠 때만
    // 옆으로 밀리고, 안쪽 줄의 양옆 20이 끝 여백이 된다. 내릴 때 위에 붙지 않는다(26번: 붙는 건 맨 위 줄만)
    <div
      ref={listRef}
      className="scrollbar-hide relative h-11 overflow-x-auto border-b border-gray-100 bg-white"
    >
      <div
        role="tablist"
        aria-label="홈 메뉴"
        className="flex h-full w-max min-w-full items-stretch justify-between gap-3 px-5"
      >
        {HOME_TABS.map(({ key, label }) => {
          const selected = key === value;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              id={`home-tab-${key}`}
              aria-selected={selected}
              aria-controls="home-tab-panel"
              onClick={() => onChange(key)}
              className={cn(
                "shrink-0 whitespace-nowrap text-base",
                selected
                  ? "font-bold text-gray-900 shadow-[inset_0_-2px_0_theme(colors.gray.900)]"
                  : "font-medium text-gray-500",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 탭 목록 맨 위 동네 버튼(앱 동네 버튼 모양, 글자 14) */
function RegionInlineButton() {
  const label = useUserCurrentLocationStore((s) => s.regionLabel);
  const openRegionSheet = useUserCurrentLocationStore((s) => s.openRegionSheet);
  return (
    <button
      type="button"
      onClick={() => {
        trackEvent("engage_location_setting", { entry_point: "home" });
        openRegionSheet("home");
      }}
      aria-label={label ? `동네 고르기, 지금 ${label}` : "동네 고르기"}
      className="flex h-10 min-w-0 items-center gap-[2px]"
    >
      <Icon name="location" width={16} height={16} className="shrink-0 text-primary" />
      {label ? (
        <span className="min-w-0 truncate text-sm font-bold text-gray-900">{label}</span>
      ) : (
        <span aria-hidden className="h-[14px] w-[52px] rounded bg-gray-50" />
      )}
      <Icon name="arrow" width={16} height={16} className="shrink-0 rotate-180 text-gray-900" />
    </button>
  );
}

/** 위 탭 "기본"·"주문 제작"·"당일픽업" 목록: 동네로 거른 케이크(새로 들어온 순), 두 줄 칸 */
const TAB_PRODUCT_QUERY: Record<
  "basic" | "custom" | "same_day_pickup",
  Partial<ProductListQueryParams>
> = {
  // 기본 케이크만(가게 화면 칩 "기본"과 같은 뜻, 9번 고침)
  basic: { productType: ProductType.BASIC_CAKE },
  // 커스텀 케이크(바로 예약·견적 받기 모두) — 맨 위에 견적 요청 칸
  custom: { productType: ProductType.CUSTOM_CAKE },
  same_day_pickup: { productCategoryTypes: [C.SAME_DAY_PICKUP] },
};

export function HomeTabProductGrid({ kind }: { kind: "basic" | "custom" | "same_day_pickup" }) {
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const { regions, isRegionSettled } = useRegionFilter();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError, refetch } =
    useProductList({
      ...TAB_PRODUCT_QUERY[kind],
      sortBy: SortBy.LATEST,
      limit: 20,
      regions,
      enabled: isRegionSettled,
    });
  useInfiniteScroll({ hasNextPage, isFetchingNextPage, fetchNextPage, loadMoreRef });
  const products = flattenAndDeduplicateInfiniteData<Product>(data);
  const totalCount = data?.pages[0]?.meta.totalItems;

  let body: React.ReactNode;
  if (isError && !data) body = <LoadErrorState fill onRetry={() => void refetch()} />;
  else if (isLoading || !isRegionSettled) body = <ProductGridSkeleton />;
  else if (products.length === 0)
    body = <RegionEmptyState filtered={!!regions} fill entryPoint="home" />;
  else
    body = (
      <>
        <div className="grid grid-cols-2 gap-x-[7px] gap-y-6">
          {products.map((product) => (
            <CakeListItem key={product.id} product={product} href={productHref(product.id)} />
          ))}
        </div>
        {hasNextPage && (
          <div ref={loadMoreRef} className="flex min-h-[80px] items-center justify-center py-6">
            {isFetchingNextPage && <div className="loading-spinner-small" />}
          </div>
        )}
      </>
    );

  return (
    <div className="px-5 pb-10 pt-3">
      {/* 이 목록은 고른 동네로 걸러져 어느 동네인지 보이고 바꿀 수 있게(홈 탭 검색창 안 동네와 같은 값·같은 창) */}
      <div className="mb-3 flex h-10 items-center justify-between">
        <RegionInlineButton />
        {totalCount != null && products.length > 0 && (
          <span className="text-sm font-bold text-gray-500">
            총 <span className="text-gray-900">{totalCount}</span>개
          </span>
        )}
      </div>
      {kind === "custom" && (
        <Link
          href={buildQuoteNewHref("HOME")}
          className="press mb-5 flex items-center gap-3 rounded-2xl bg-gray-50 px-4 py-[14px]"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-gray-900">
              찾는 디자인이 없으면 사진으로 물어보세요
            </span>
            <span className="mt-[2px] block text-xs text-gray-500">
              사진만 올리면 근처 가게 견적이 와요
            </span>
          </span>
          <span className="shrink-0 text-sm font-bold text-primary">견적 받기 ›</span>
        </Link>
      )}
      {body}
    </div>
  );
}

function ProductGridSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-2 gap-x-[7px] gap-y-6">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i}>
          <Skeleton className="aspect-square w-full rounded-xl" />
          <div className="mt-2 space-y-1.5">
            <SkeletonText className="w-16" />
            <SkeletonText className="w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * 동네 칸에 보일 동네(2026-11-30 운영자: 추천 12곳). 손님이 케이크를 사러 가는 곳 · 주문 케이크 가게가 많은 곳 ·
 * 우리 손님이 있는 곳 · 연락할 사장님 후보가 있는 곳에 많이 해당하는 순서(서울·경기만), 이름은 동네 고르기 창의 이름 그대로.
 * 사진은 그 동네 명소(CC0·퍼블릭 도메인, 출처는 docs/web-user "홈 동네 칸 사진 출처"). 월간 결산 때 다시 본다
 */
const HOME_REGIONS: { depth1: string; label: string; image: string }[] = [
  { depth1: "서울", label: "서초구", image: "seocho" },
  { depth1: "서울", label: "관악구", image: "gwanak" },
  { depth1: "서울", label: "마포구", image: "mapo" },
  { depth1: "서울", label: "송파구", image: "songpa" },
  { depth1: "경기", label: "고양", image: "goyang" },
  { depth1: "서울", label: "강남구", image: "gangnam" },
  { depth1: "경기", label: "수원", image: "suwon" },
  { depth1: "경기", label: "성남", image: "seongnam" },
  { depth1: "서울", label: "성동구", image: "seongdong" },
  { depth1: "서울", label: "용산구", image: "yongsan" },
  { depth1: "서울", label: "광진구", image: "gwangjin" },
  { depth1: "서울", label: "영등포구", image: "yeongdeungpo" },
];

/**
 * 어느 동네 칸(2026-11-29~30 운영자: 캐치테이블 "어디로 가시나요?"처럼 어떤 날 위에, 명소 사진, 크기 2).
 * 둥근 네모 사진(칸과 같은 크기라 첫 사진이 제목과 같은 왼쪽이고 어떤 날 원과 세로 줄이 같다) + 이름, 두 줄로 옆으로 넘긴다.
 * 가게가 들어온 동네가 맨 앞. 누르면 그 동네로 바꾸고(동네 창에서 고른 것과 같음) 그 동네 케이크 목록(검색 화면)으로 간다.
 * 크기는 12-03 운영자 "조금만 더 크게, 좌우 간격 살짝"(전에는 칸 60 · 사이 10). 폭마다 오른쪽 끝에 다음 칸이 걸쳐 보여
 * 옆으로 밀 수 있음을 알린다(12-01: 375에서 다음 칸이 2px만 보이던 것) — 그래서 폭 구간마다 값이 다르다:
 * - 405 위(플립6 411 · 아이폰 414 · 430 · 440 · PC 638): 칸 63 · 사이 12 — 여섯째 칸이 16~45px 보인다
 * - 375~404(아이폰 390 · 393 · 402, 갤럭시 384): 칸 68 · 사이 14 — 63 · 12면 다섯 칸이 화면에 거의 딱 맞아 다음 칸이
 *   안 보이거나 몇 px만 보이므로(390은 안 보임, 402는 7px) 네 칸 반이 보이게 키운다
 * - 375 아래(360 등): 칸 63 · 사이 12
 * 사진 반지름은 칸의 32%(60일 때 19). 어떤 날 원도 같은 칸 · 사이(OccasionGrid)
 */
export function RegionTiles() {
  const { ref, isDragging, dragProps } = useDragScroll();
  const requestRegionChoice = useUserCurrentLocationStore((s) => s.requestRegionChoice);
  const { data: regionsData } = useStoreRegions();
  // 가게 수로 순서를 바꾸는 건 붙은 뒤에(서버 그림은 정한 순서 그대로라, 동네 목록이 먼저 와도 첫 그림이 어긋나지 않게)
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const items = useMemo(() => {
    const storeCount = (depth1: string, label: string) =>
      (mounted &&
        regionsData?.regions
          .find((r) => r.depth1.label === depth1)
          ?.depth2.find((d) => d.label === label)?.storeCount) ||
      0;
    const withCount = HOME_REGIONS.map((r) => ({
      ...r,
      storeCount: storeCount(r.depth1, r.label),
    }));
    return [
      ...withCount.filter((r) => r.storeCount > 0),
      ...withCount.filter((r) => !r.storeCount),
    ];
  }, [regionsData, mounted]);
  return (
    <div
      ref={ref}
      {...dragProps}
      className={cn(
        "scrollbar-hide select-none overflow-x-auto",
        isDragging ? "cursor-grabbing" : "cursor-grab",
      )}
    >
      {/* 안쪽 판에 양옆 여백(넘기는 칸의 끝 여백이 브라우저마다 빠지지 않게) */}
      <div className="grid w-max grid-flow-col grid-rows-2 gap-x-[12px] gap-y-[20px] px-5 py-[2px] auto-cols-[63px] max-[404px]:gap-x-[14px] max-[404px]:auto-cols-[68px] max-[374px]:gap-x-[12px] max-[374px]:auto-cols-[63px]">
        {items.map((r) => (
          <Link
            key={r.label}
            href={`${PATHS.SEARCH}?tab=product`}
            draggable={false}
            onClick={() =>
              requestRegionChoice(
                {
                  label: r.label,
                  storeCount: r.storeCount,
                  depth1Label: r.depth1,
                  selectedLabels: [r.label],
                },
                "home_region",
              )
            }
            className="press flex flex-col items-center gap-[6px]"
          >
            <span className="relative block aspect-square w-full overflow-hidden rounded-[32%] bg-gray-50">
              {/* 아래 이름이 동네를 읽어 주므로 사진은 읽지 않는다.
                  사진은 240px · 20KB 안으로 미리 줄여 넣었다(사진은 변환 없이 원본 그대로 간다 — next.config.ts images) */}
              <FadeInImage
                src={`/images/home-region/${r.image}.jpg`}
                alt=""
                fill
                sizes="68px"
                draggable={false}
                className="object-cover"
              />
            </span>
            <span className="whitespace-nowrap text-[13px] font-semibold leading-[16px] text-gray-900">
              {r.label}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/**
 * 어떤 날 칸: 상황 카테고리 7개(무슨 날·누구에게, 시즌 칸은 철에만), 칸마다 정해 둔 디자인 사진.
 * 누르면 그 상황의 케이크 디자인. 시즌 칸은 그 시즌 디자인이 보일 때만(크리스마스 11월 1일 ~ 12월 25일)
 */
const OCCASIONS: { value: C; label: string; designId: string; seasonal?: boolean }[] = [
  { value: C.BIRTHDAY, label: "생일", designId: "sprinkle-mint-lettering" },
  { value: C.COUPLE, label: "연인·기념일", designId: "heart-love-red" },
  { value: C.THANKS, label: "부모님·감사", designId: "carnation-pearl" },
  { value: C.BABY, label: "백일·돌", designId: "baegil-gold-lettering" },
  { value: C.CONGRATS, label: "축하", designId: "white-wave-sparkler" },
  { value: C.WEDDING, label: "결혼·프로포즈", designId: "heart-white-engaged" },
  { value: C.SEASON, label: "크리스마스", designId: "christmas-wreath-lettering", seasonal: true },
];

/**
 * 동그란 사진 + 이름은 사진 아래, 한 줄로 옆으로 넘긴다(11-15 운영자: D3 원, 한 줄 ②).
 * 이름이 사진 밖이라 늘 읽히고, 위 카테고리(네모 칸)와 모양이 달라 섞여 보이지 않는다.
 * 원 · 칸 · 사이는 바로 위 동네 칸(RegionTiles)과 같아 두 줄이 같은 세로 줄에 선다 — 405 위 63 · 12, 375~404 68 · 14, 375 아래 63 · 12
 * (11-30 운영자 1번 원 56, 12-01 "살짝 더 크게" 60 · 사이 10, 12-03 "조금만 더 크게, 좌우 간격 살짝". 처음엔 원 64 · 칸 72 · 사이 12).
 * 폭마다 오른쪽 끝에 다음 칸이 걸쳐 밀 수 있음을 알린다. 시즌 칸은 철에만 보이고 맨 앞에 둔다
 */
export function OccasionGrid({ showSeason }: { showSeason: boolean }) {
  const { ref, isDragging, dragProps } = useDragScroll();
  const items = useMemo(() => {
    const visible = OCCASIONS.filter((o) => showSeason || !o.seasonal).map((o) => {
      const design = getDesign(o.designId);
      return { ...o, src: design ? designImageSrc(design.image.thumb) : undefined };
    });
    return [...visible.filter((o) => o.seasonal), ...visible.filter((o) => !o.seasonal)];
  }, [showSeason]);
  return (
    <div
      ref={ref}
      {...dragProps}
      className={cn(
        "scrollbar-hide flex select-none gap-[12px] overflow-x-auto py-[2px] pl-5 max-[404px]:gap-[14px] max-[374px]:gap-[12px]",
        isDragging ? "cursor-grabbing" : "cursor-grab",
      )}
    >
      {items.map((o) => (
        <Link
          key={o.value}
          href={buildCategorySearchHref(o.value, "design", "home_occasion")}
          draggable={false}
          className="press flex w-[63px] shrink-0 flex-col items-center gap-[6px] max-[404px]:w-[68px] max-[374px]:w-[63px]"
        >
          <span className="relative block aspect-square w-full overflow-hidden rounded-full bg-gray-50">
            {o.src && (
              // 아래 이름이 같은 이름을 읽어 주므로 사진은 읽지 않는다
              <FadeInImage
                src={o.src}
                alt=""
                fill
                sizes="68px"
                draggable={false}
                className="object-cover"
              />
            )}
          </span>
          <span className="whitespace-nowrap text-xs font-semibold text-gray-900">{o.label}</span>
        </Link>
      ))}
      {/* 끝 여백(앞 20px과 같게: 사이 + 이 칸 = 20) */}
      <div aria-hidden className="w-[8px] shrink-0 max-[404px]:w-[6px] max-[374px]:w-[8px]" />
    </div>
  );
}

/** 케이크 디자인 카드 줄 맨 끝 견적 카드(11-15 운영자: Q3 자리 + T7 모양, 12-06 카드가 작아져 글씨도 줄임) */
export function QuoteEndCard() {
  return (
    <Link href={buildQuoteNewHref("HOME")} className="absolute inset-0 flex flex-col bg-white">
      <span className="relative block h-[58%]">
        <Image
          src="/images/quote/cake-bento.jpg"
          alt=""
          fill
          sizes="240px"
          className="object-cover"
        />
        <span className="absolute left-[12px] top-[12px] rounded-full bg-white/90 px-[10px] py-[4px] text-xs font-bold text-gray-900">
          견적
        </span>
      </span>
      <span className="flex flex-1 flex-col px-[14px] pb-[14px] pt-[12px]">
        <span className="block text-base font-bold leading-[1.35] text-gray-900">
          찾는 디자인이 없으면
          <br />
          사진으로 물어보세요
        </span>
        <span className="mt-[6px] block break-keep text-xs text-gray-500">
          사진만 올리면 근처 가게 견적이 와요
        </span>
        <span className="mt-auto block text-sm font-bold text-primary">견적 받기 ›</span>
      </span>
    </Link>
  );
}

/** 바로 예약할 수 있는 케이크: 새로 들어온 / 많이 저장한 탭(11-15 운영자: P2). 고른 동네로 거른다(2026-11-28 결정 10-2) */
const PRODUCT_TAB_KEY = "picake:homeProductTab";

export function ProductTabsSection() {
  const [tab, setTab] = useState<"latest" | "saved">("latest");
  // 상품을 보고 뒤로 오면 고르던 탭 그대로(첫 그림은 서버와 같게 "새로 들어온", 붙은 뒤 바꾼다)
  useEffect(() => {
    try {
      if (sessionStorage.getItem(PRODUCT_TAB_KEY) === "saved") setTab("saved");
    } catch {
      /* 저장소를 못 쓰면 처음 탭 */
    }
  }, []);
  const chooseTab = (next: "latest" | "saved") => {
    setTab(next);
    try {
      sessionStorage.setItem(PRODUCT_TAB_KEY, next);
    } catch {
      /* 저장소를 못 써도 이번 화면에서는 바뀐다 */
    }
  };
  // 바로 예약할 수 있는 상품만(견적 받기 상품은 빼고, 기획 I-01 2026-11-19)
  const { regions, isRegionSettled } = useRegionFilter();
  const latest = useProductList({
    sortBy: SortBy.LATEST,
    limit: 10,
    orderMethod: "RESERVATION",
    regions,
    enabled: isRegionSettled,
  });
  const saved = useProductList({
    sortBy: SortBy.POPULAR,
    limit: 10,
    orderMethod: "RESERVATION",
    regions,
    enabled: isRegionSettled,
  });
  const current = tab === "latest" ? latest : saved;
  const products: Product[] = current.data?.pages?.[0]?.data?.slice(0, 10) ?? [];
  const tabs = [
    { key: "latest", label: "새로 들어온" },
    { key: "saved", label: "많이 저장한" },
  ] as const;

  return (
    <section>
      <SectionTitle
        rest="바로 예약할 수 있는 케이크"
        right={
          <Link href={`${PATHS.SEARCH}?tab=product`} className="shrink-0 text-sm text-gray-500">
            더 보기 ›
          </Link>
        }
      />
      <div role="tablist" aria-label="상품 순서" className="flex gap-[8px] px-5 pb-[16px]">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`home-product-tab-${key}`}
            aria-controls="home-product-panel"
            aria-selected={tab === key}
            onClick={() => chooseTab(key)}
            className={cn(
              "h-[34px] rounded-full px-[14px] text-sm",
              tab === key ? "bg-primary-50 font-bold text-primary" : "bg-gray-50 text-gray-700",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="home-product-panel" aria-labelledby={`home-product-tab-${tab}`}>
        <CakeListSlider
          products={products}
          isLoading={current.isLoading || !isRegionSettled}
          onRetry={current.isError && !current.data ? () => void current.refetch() : undefined}
          getProductHref={productHref}
          empty={<RegionEmptyState filtered={!!regions} entryPoint="home" />}
        />
      </div>
    </section>
  );
}
