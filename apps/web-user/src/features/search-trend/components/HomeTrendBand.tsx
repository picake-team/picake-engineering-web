"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/apps/web-user/common/components/icons";
import { cn } from "@/apps/web-user/common/lib/utils";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { TrendChangeMark } from "@/apps/web-user/features/search-trend/components/TrendChangeMark";
import type { SearchTrendItem } from "@/apps/web-user/features/search-trend/types/search-trend.type";
import { SEARCH_FROM_HOME_TREND } from "@/apps/web-user/features/search-trend/utils/search-trend.util";

/** 한 순위를 보이는 시간 */
const ROLL_INTERVAL_MS = 3000;

/**
 * 홈 검색창 바로 아래 "요즘 뜨는" 띠(2026-12-13 운영자 결정 34번: 칸 없이 주황 배지 + 순위 한 줄 + ›).
 * 1~10위가 3초마다 아래에서 올라오며 바뀌고("동작 줄이기"면 1위에 멈춤), 누르면 검색 첫 화면(1~10위 두 줄)으로 간다.
 * 글자는 검색창과 같은 14(배지·표시만 11), 사이는 모두 8. 안쪽 여백은 검색창 글자·돋보기와 같은 세로 줄
 * (흰 판 20 + 검색창 테두리 1 + 안쪽 16 = 17). 높이 40에 글자 줄 20이라 위아래가 10씩 비어,
 * 검색창·아이콘과의 사이(바깥 6 + 10)가 위아래 모두 16으로 같다. 순위가 없으면 그리지 않는다(HomeScreen)
 */
export function HomeTrendBand({ items }: { items: SearchTrendItem[] }) {
  // 넘긴 횟수. 처음 그림(서버 HTML)은 1위를 움직임 없이 그대로 보이고, 넘길 때부터 올라오는 움직임
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setTick(0);
    if (items.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setTick((t) => t + 1), ROLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [items]);

  const item = items[tick % items.length];
  if (!item) return null;

  return (
    <Link
      href={`${PATHS.SEARCH}?from=${SEARCH_FROM_HOME_TREND}`}
      onClick={() => trackEvent("engage_home_trend", { keyword: item.label, rank: item.rank })}
      aria-label="요즘 뜨는 검색어 1~10위 보기"
      className="press mt-[6px] flex h-10 items-center gap-2 px-[17px]"
    >
      {/* 진한 주황 배지는 디자인 기준의 예외(12-13 운영자가 34번을 고름 — 카테고리 "N"과 같은 주황) */}
      <span
        aria-hidden
        className="flex h-5 shrink-0 items-center rounded-[6px] bg-primary px-[6px] text-2xs font-bold text-white"
      >
        요즘 뜨는
      </span>
      <span aria-hidden className="h-5 min-w-0 flex-1 overflow-hidden">
        <span
          key={tick}
          className={cn(
            "flex h-5 items-center gap-2",
            tick > 0 && "animate-rise motion-reduce:animate-fade-in",
          )}
        >
          <span
            className={cn(
              "shrink-0 text-sm font-bold tabular-nums",
              item.rank <= 3 ? "text-primary" : "text-gray-900",
            )}
          >
            {item.rank}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-gray-900">{item.label}</span>
          <TrendChangeMark change={item.change} />
        </span>
      </span>
      <Icon name="arrow" width={16} height={16} className="shrink-0 rotate-90 text-gray-400" />
    </Link>
  );
}
