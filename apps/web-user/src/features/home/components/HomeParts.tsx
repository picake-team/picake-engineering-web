"use client";

/**
 * 손님 홈의 칸들(2026-11-15 운영자가 칸마다 고른 모양, 시안 모음 아티팩트에서 고름).
 */
import { Spinner } from "@/apps/web-user/common/components/spinners/Spinner";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/apps/web-user/common/components/icons";
import { cn } from "@/apps/web-user/common/lib/utils";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { SEASONS, type SeasonKey } from "@/apps/web-user/common/constants/season.constant";
import { useDragScroll } from "@/apps/web-user/common/hooks/useDragScroll";
import { FadeInImage } from "@/apps/web-user/common/components/motion/FadeInImage";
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
import type { HomeTopTone } from "@/apps/web-user/features/home/utils/home-top-tone.util";
import { CakeListItem } from "@/apps/web-user/features/product/components/cards/CakeListItem";
import { CakeGridCard } from "@/apps/web-user/features/product/components/cards/CakeGridCard";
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

/** 칸 사이를 나누는 회색 띠(배민·파리바게뜨처럼 화면 끝까지) */
export function GrayBand({ className }: { className?: string }) {
  return <div aria-hidden className={cn("h-2 bg-gray-50", className)} />;
}

/**
 * 칸 제목: 모두 검정 한 색(12-06 운영자 — 이런 디자인 · 바로 예약에 이어 어느 동네 · 어떤 날도 앞 말 주황을 뺌).
 * 글자 크기·굵기는 "이런 디자인" 제목(DesignMagazineSection)과 같다
 */
export function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 px-5 pb-[14px]">
      <h2 className="min-w-0 text-xl font-bold leading-[28px] text-gray-900">{title}</h2>
      {right}
    </div>
  );
}

/**
 * 맨 위 줄·탭 글씨 색(톤마다). 흰 톤은 지금까지의 흰 머리줄.
 * 색 바탕에서는 회색 대신 글씨 색을 흐리게 써서 배너 색이 중간 밝기여도 읽힌다
 * (안 고른 탭 4.5:1 이상 — 12-06 검증 배너 #94B6C8에서 gray-600은 2.6:1, 검정 75%는 4.6:1)
 */
const TOP_TONE = {
  white: {
    text: "text-gray-900",
    tabOn: "text-gray-900 shadow-[inset_0_-2px_0_theme(colors.gray.900)]",
    tabOff: "text-gray-500",
  },
  light: {
    text: "text-gray-900",
    tabOn: "text-gray-900 shadow-[inset_0_-2px_0_theme(colors.gray.900)]",
    tabOff: "text-gray-900/75",
  },
  dark: {
    text: "text-white",
    tabOn: "text-white shadow-[inset_0_-2px_0_#fff]",
    tabOff: "text-white/80",
  },
} as const satisfies Record<HomeTopTone, Record<string, string>>;

/** 색이 바뀔 때(배너 넘김·내림) 스르륵. "동작 줄이기"면 바로 바뀐다 */
const TONE_TRANSITION = "transition-colors duration-slow ease-enter motion-reduce:transition-none";

/** 홈 검색 입구(흰 판 검색창 · 맨 위 줄 돋보기) 공통: 검색 페이지로 가면서 키보드를 누른 순간에 미리 띄운다 */
function useOpenSearch() {
  const router = useRouter();
  return () => {
    trackEvent("engage_search_bar");
    // 검색 페이지에 도착하자마자 키보드가 올라오도록, 누른 순간에 미리 띄워 둔다
    primeSoftKeyboard();
    router.push(PATHS.SEARCH);
  };
}

/**
 * 맨 위 줄: 왼쪽 끝 동네 · 알림. 내릴 때 위에 붙는 건 이 줄만(26번).
 * 동네는 12-06 시안 4번 그대로 — 검색 화면 머리줄 동네 버튼과 같은 모양(핀 20 · 이름 16 굵게 · ▾ 20, 길면 …).
 * 검색창은 12-13 운영자 "검색 영역만 아이콘 위로, 예전 그 자리 검색 인풋 그대로"로 흰 판(`HomeSearchBox`)에 되돌렸고,
 * 그 검색창이 이 줄 아래로 지나가면(또는 검색창이 없는 다른 탭이면) 알림 왼쪽에 돋보기가 나온다(11-29~12-06과 같음).
 * 바탕은 홈 탭에서 지금 배너의 맨 위 색(`bg`)을 따라가고, 흰 판이 이 줄에 닿을 만큼 내리면 흰색으로 돌아온다
 */
export function HomeTopBar({
  bg,
  tone,
  showSearchIcon,
}: {
  bg: string | null;
  tone: HomeTopTone;
  showSearchIcon: boolean;
}) {
  const openSearch = useOpenSearch();
  const { data: unread = 0 } = useAlarmUnreadCount();
  const label = useUserCurrentLocationStore((s) => s.regionLabel);
  const openRegionSheet = useUserCurrentLocationStore((s) => s.openRegionSheet);
  const t = TOP_TONE[tone];
  return (
    <header
      className={cn(
        "sticky top-0 z-50 flex h-[56px] items-center gap-4 px-5",
        tone === "white" && "bg-white",
        TONE_TRANSITION,
        t.text,
      )}
      style={tone === "white" || !bg ? undefined : { backgroundColor: bg }}
    >
      {/* 검색창이 빠져 동네 이름은 돋보기·알림 앞까지 쓴다(넘치면 …) */}
      <button
        type="button"
        onClick={() => {
          trackEvent("engage_location_setting", { entry_point: "home" });
          openRegionSheet("home");
        }}
        aria-label={label ? `동네 고르기, 지금 ${label}` : "동네 고르기"}
        className="flex h-10 min-w-0 items-center"
      >
        <Icon name="location" width={20} height={20} className="shrink-0 text-primary" />
        {label ? (
          <span className="ml-1 min-w-0 truncate text-base font-bold">{label}</span>
        ) : (
          <span aria-hidden className="ml-1 h-[18px] w-[64px] rounded bg-current opacity-10" />
        )}
        <Icon name="arrow" width={20} height={20} className="shrink-0 rotate-180" />
      </button>
      <span aria-hidden className="flex-1" />
      {showSearchIcon && (
        <button
          type="button"
          aria-label="검색"
          onClick={openSearch}
          className="flex h-6 w-6 shrink-0 items-center justify-center"
        >
          <Icon name="search" width={24} height={24} />
        </button>
      )}
      <Link
        href={PATHS.ALARM}
        className="relative flex shrink-0 items-center justify-center"
        aria-label={unread > 0 ? `알림, 안 읽은 알림 ${unread}개` : "알림"}
      >
        <Icon name="alarm" width={24} height={24} />
        {unread > 0 && (
          <span className="absolute right-[1px] top-[1px] h-1 w-1 rounded-full bg-primary" />
        )}
      </Link>
    </header>
  );
}

/**
 * 홈 흰 판 맨 위 검색창(12-13 운영자: 맨 위 줄 검색창을 아이콘 위 예전 자리로, 모양도 예전 그대로).
 * 11-29~12-06 이 자리 검색창(흰 바탕 · 테두리 gray-100 · 옅은 그림자, 높이 44)에서 왼쪽 동네 칸만 뺐다 —
 * 동네는 맨 위 줄 왼쪽 끝에 그대로 둔다. 글자 14 한 줄(좁으면 …), 돋보기 18은 오른쪽 끝(맨 위 줄 돋보기와 같은 쪽)
 */
export function HomeSearchBox() {
  const openSearch = useOpenSearch();
  return (
    <button
      type="button"
      onClick={openSearch}
      className="flex h-11 w-full items-center gap-2 rounded-full border border-gray-100 bg-white px-4 text-left shadow-[0px_3px_10px_0px_rgba(0,0,0,0.04)]"
    >
      <span className="min-w-0 flex-1 truncate text-sm text-gray-400">
        어떤 케이크를 찾으시나요?
      </span>
      <Icon name="search" width={18} height={18} className="shrink-0 text-gray-800" />
    </button>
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
 * 아이콘 그림이 있는 철(크리스마스 11/1~12/25, season.constant)에만 맨 앞에 "N"과 함께 — 그 밖에는 14칸(마지막 줄 4칸).
 * 당일픽업·주문 제작은 위 탭에 있어 아이콘에서 뺐다(예전 "오늘 바로 가져갈 수 있어요" 줄도 없앰).
 * 숫자·생화는 새 카테고리(서버 backend #195), 그림은 지금 앱 그림과 같은 세 색·모양으로 새로 그림(트리만 초록)
 */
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

export function CategoryTiles({ seasons }: { seasons: SeasonKey[] }) {
  const seasonal = seasons.flatMap((key): Tile[] => {
    const { label, categoryIcon } = SEASONS[key];
    return categoryIcon ? [{ ...categoryTile(C.SEASON, categoryIcon, label), isNew: true }] : [];
  });
  const tiles = [...seasonal.slice(0, 1), ...CATEGORY_TILES];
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
  bg = null,
  tone = "white",
}: {
  value: HomeTabName;
  onChange: (next: HomeTabName) => void;
  /** 홈 탭에서 지금 배너의 맨 위 색(맨 위 줄과 같은 색, 12-06 시안 4번). 없으면 흰 바탕 + 아래 선 */
  bg?: string | null;
  tone?: HomeTopTone;
}) {
  const t = TOP_TONE[bg ? tone : "white"];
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
    // 글씨 14(12-06 운영자, 앱의 다른 탭과 같게 — 16이면 바로 위 굵은 동네 이름과 맞먹어 보임): 글자 합 약 200이라
    // 사이는 390 폭 37 · 320 폭 20. 글씨를 키운 기기처럼 넘칠 때만 옆으로 밀리고, 안쪽 줄의 양옆 20이 끝 여백이 된다.
    // 내릴 때 위에 붙지 않는다(26번: 붙는 건 맨 위 줄만)
    <div
      ref={listRef}
      className={cn(
        "scrollbar-hide relative h-11 overflow-x-auto",
        TONE_TRANSITION,
        bg ? "" : "border-b border-gray-100 bg-white",
      )}
      style={bg ? { backgroundColor: bg } : undefined}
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
                "shrink-0 whitespace-nowrap text-sm",
                TONE_TRANSITION,
                selected ? cn("font-bold", t.tabOn) : cn("font-medium", t.tabOff),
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
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    isLoading,
    isError,
    refetch,
  } = useProductList({
    ...TAB_PRODUCT_QUERY[kind],
    sortBy: SortBy.LATEST,
    limit: 20,
    regions,
    enabled: isRegionSettled,
  });
  useInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    loadMoreRef,
  });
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
            {isFetchingNextPage && <Spinner size={16} className="text-gray-300" />}
          </div>
        )}
      </>
    );

  return (
    <div className="px-5 pb-10 pt-3">
      {/* 고른 동네는 맨 위 줄 동네 버튼이 보여 주고 바꾼다(12-06 시안 4번 — 예전 목록 맨 위 동네 버튼은 겹쳐서 뺌) */}
      {totalCount != null && products.length > 0 && (
        <p className="mb-3 text-sm font-bold text-gray-500">
          총 <span className="text-gray-900">{totalCount}</span>개
        </p>
      )}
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
 * 사이는 어느 폭에서나 가로 20 · 세로 20 — 화면 양옆 여백 20과 같다(12-13 운영자 "칸은 살짝만 줄이고 사이는 조금만 더
 * 일관된 간격으로 늘려줘": 칸 −4 · 사이 +4라 칸 사이 거리는 그대로. 12-06 "좌우·위아래 간격 일정하게" 16,
 * 12-03 가로 12~14 · 세로 20). 폭마다 오른쪽 끝에 다음 칸이 걸쳐 보여 옆으로 밀 수 있음을 알린다
 * (12-01: 375에서 다음 칸이 2px만 보이던 것) — 그래서 칸 크기는 폭 구간마다 다르다.
 * 12-13 저녁 운영자 "사각형 크기 좀만 줄여줘"로 한 번 더 줄임(사이 20은 그대로, 다음 칸이 걸쳐 보이는 크기 중 작은 쪽):
 * - 421 위(아이폰 428 · 430 · 440, PC 638): 칸 55(전 59) — 여섯째 칸이 33~45px 보인다(PC는 다 들어감)
 * - 400~420(아이폰 402 · 플립6 411 · 412 · 아이폰 414): 칸 53(전 64·66) — 여섯째 칸이 17~29px 보인다
 *   (사이 20에서 56~63은 다섯 칸이 딱 맞거나 거의 다 보여 밀 수 있는지 모른다)
 * - 375~399(아이폰 375 · 390 · 393, 갤럭시 384): 칸 61(전 64) — 다섯째 칸이 31~49px 보인다
 * - 375 아래(360 등): 칸 55(전 59) — 다섯째 칸이 40px 보인다(320은 넷째 칸까지 딱 맞아 걸쳐 보이지 않음, 전과 같음)
 * 사진 반지름은 칸의 32%. 어떤 날 원도 같은 칸 · 사이(OccasionGrid, 12-13부터 안 보임)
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
      <div className="grid w-max grid-flow-col grid-rows-2 gap-x-[20px] gap-y-[20px] px-5 py-[2px] auto-cols-[55px] max-[420px]:auto-cols-[53px] max-[399px]:auto-cols-[61px] max-[374px]:auto-cols-[55px]">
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
                sizes="61px"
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
 * 어떤 날 칸: 상황 카테고리 6개(무슨 날·누구에게), 칸마다 정해 둔 디자인 사진. 누르면 그 상황의 케이크 디자인.
 * 맨 앞에는 지금 철의 칸이 붙는다(크리스마스·졸업·발렌타인… — season.constant의 표)
 */
const OCCASIONS: { value: C; label: string; designId: string }[] = [
  { value: C.BIRTHDAY, label: "생일", designId: "sprinkle-mint-lettering" },
  { value: C.COUPLE, label: "연인·기념일", designId: "heart-love-red" },
  { value: C.THANKS, label: "부모님·감사", designId: "carnation-pearl" },
  { value: C.BABY, label: "백일·돌", designId: "baegil-gold-lettering" },
  { value: C.CONGRATS, label: "축하", designId: "white-wave-sparkler" },
  { value: C.WEDDING, label: "결혼·프로포즈", designId: "heart-white-engaged" },
];

/** 철 칸은 그 말(졸업·발렌타인)도 같이 넘겨 딱 맞는 디자인이 먼저 나온다 */
const occasionHref = (category: C, q?: string) =>
  buildCategorySearchHref(category, "design", "home_occasion") +
  (q ? `&q=${encodeURIComponent(q)}` : "");

/**
 * 동그란 사진 + 이름은 사진 아래, 한 줄로 옆으로 넘긴다(11-15 운영자: D3 원, 한 줄 ②).
 * 이름이 사진 밖이라 늘 읽히고, 위 카테고리(네모 칸)와 모양이 달라 섞여 보이지 않는다.
 * 원 · 칸 · 사이는 바로 위 동네 칸(RegionTiles)과 같아 두 줄이 같은 세로 줄에 선다 — 사이는 어느 폭에서나 20,
 * 칸은 421 위 59 · 405~420 66 · 375~404 64 · 375 아래 59(11-30 운영자 1번 원 56, 12-01 "살짝 더 크게" 60 · 사이 10,
 * 12-03 "조금만 더 크게, 좌우 간격 살짝" 63~68 · 12~14, 12-06 "동네 칸과 일관되게" 사이 16, 12-13 "칸은 살짝 줄이고
 * 사이는 일관되게 조금 더" 칸 −4 · 사이 20. 처음엔 원 64 · 칸 72 · 사이 12).
 * 폭마다 오른쪽 끝에 다음 칸이 걸쳐 밀 수 있음을 알린다. 시즌 칸은 철에만 보이고 맨 앞에 둔다
 */
export function OccasionGrid({ seasons }: { seasons: SeasonKey[] }) {
  const { ref, isDragging, dragProps } = useDragScroll();
  const items = useMemo(() => {
    const seasonal = seasons.flatMap((key) => {
      const { label, occasion } = SEASONS[key];
      if (!occasion) return [];
      const { category, q, designId } = occasion;
      return [{ key: key as string, label, designId, href: occasionHref(category, q) }];
    });
    const always = OCCASIONS.map((o) => ({ ...o, key: o.value, href: occasionHref(o.value) }));
    return [...seasonal, ...always].map((o) => {
      const design = getDesign(o.designId);
      return { ...o, src: design ? designImageSrc(design.image.thumb) : undefined };
    });
  }, [seasons]);
  return (
    <div
      ref={ref}
      {...dragProps}
      className={cn(
        "scrollbar-hide select-none overflow-x-auto",
        isDragging ? "cursor-grabbing" : "cursor-grab",
      )}
    >
      {/* 양옆 여백 20은 안쪽 줄에(동네 칸과 같게 — 넘기는 줄의 끝 여백이 브라우저마다 빠지지 않게) */}
      <div className="flex w-max gap-[20px] px-5 py-[2px]">
        {items.map((o) => (
          <Link
            key={o.key}
            href={o.href}
            draggable={false}
            className="press flex w-[59px] shrink-0 flex-col items-center gap-[6px] max-[420px]:w-[66px] max-[404px]:w-[64px] max-[374px]:w-[59px]"
          >
            <span className="relative block aspect-square w-full overflow-hidden rounded-full bg-gray-50">
              {o.src && (
                // 아래 이름이 같은 이름을 읽어 주므로 사진은 읽지 않는다
                <FadeInImage
                  src={o.src}
                  alt=""
                  fill
                  sizes="66px"
                  draggable={false}
                  className="object-cover"
                />
              )}
            </span>
            <span className="whitespace-nowrap text-xs font-semibold text-gray-900">{o.label}</span>
          </Link>
        ))}
      </div>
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
          sizes="200px"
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

/**
 * 바로 예약할 수 있는 케이크(12-06 운영자 8번): 새로 들어온 순 3열 격자 6개, 더 보려면 제목 옆 "더 보기".
 * 고른 동네로 거르고(2026-11-28 결정 10-2), 그 동네에 없으면 칸을 그리지 않는다(같은 날 C — 빈 그림 칸 대신).
 * 11-15의 "새로 들어온 / 많이 저장한" 탭(P2)은 뺐다(같은 케이크를 순서만 바꿔 보여 줘서, 많이 저장한 순은 검색 상품 탭).
 * 칸이 없을 때 여백도 같이 사라지게 위 여백은 `className`으로 받는다
 */
const RESERVE_CAKE_COUNT = 6;

export function ReserveCakeSection({ className }: { className?: string }) {
  // 바로 예약할 수 있는 상품만(견적 받기 상품은 빼고, 기획 I-01 2026-11-19)
  const { regions, isRegionSettled } = useRegionFilter();
  const { data, isLoading, isError, refetch } = useProductList({
    sortBy: SortBy.LATEST,
    limit: RESERVE_CAKE_COUNT,
    orderMethod: "RESERVATION",
    regions,
    enabled: isRegionSettled,
  });
  const products: Product[] = data?.pages?.[0]?.data?.slice(0, RESERVE_CAKE_COUNT) ?? [];
  const loading = isLoading || !isRegionSettled;
  const failed = isError && !data;
  if (!loading && !failed && products.length === 0) return null;

  return (
    <section className={cn("pb-[8px]", className)}>
      <SectionTitle
        title="바로 예약할 수 있는 케이크"
        right={
          <Link href={`${PATHS.SEARCH}?tab=product`} className="shrink-0 text-sm text-gray-500">
            더 보기 ›
          </Link>
        }
      />
      {loading ? (
        <div aria-hidden className="grid grid-cols-3 gap-x-[8px] px-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i}>
              <Skeleton className="aspect-square w-full rounded-[10px]" />
              <div className="mt-2 space-y-1.5">
                <SkeletonText className="w-4/5" />
                <SkeletonText className="w-3/5" />
                <SkeletonText className="w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : failed ? (
        <LoadErrorState onRetry={() => void refetch()} />
      ) : (
        <div className="grid grid-cols-3 gap-x-[8px] gap-y-[18px] px-5">
          {products.map((product) => (
            <CakeGridCard key={product.id} product={product} href={productHref(product.id)} />
          ))}
        </div>
      )}
    </section>
  );
}
