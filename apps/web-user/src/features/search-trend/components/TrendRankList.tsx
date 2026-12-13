"use client";

import { cn } from "@/apps/web-user/common/lib/utils";
import { TrendChangeMark } from "@/apps/web-user/features/search-trend/components/TrendChangeMark";
import type { SearchTrendItem } from "@/apps/web-user/features/search-trend/types/search-trend.type";
import { formatTrendBasis } from "@/apps/web-user/features/search-trend/utils/search-trend.util";

/**
 * 검색 첫 화면 "요즘 뜨는 검색어" 1~10위(2026-12-13 운영자 결정 1번): 추천 검색어 자리에 두 줄(왼쪽 1~5 · 오른쪽 6~10).
 * 1~3위 숫자는 주황, 어제와 비교해 ▲·▼·NEW·–, 오른쪽 위에 "12.12 기준 · 네이버 검색"(네이버는 설명에만 쓴다 — 상표 지침).
 * 누르면 그 말로 바로 찾는다. 제목 줄은 최근 검색어 제목과 같은 높이 45 · 글자 14 굵게, 줄은 42
 */
export function TrendRankList({
  items,
  basedOn,
  titleClassName,
  onPick,
}: {
  items: SearchTrendItem[];
  basedOn: string | null;
  /** 같은 화면 다른 칸 제목과 같은 모양 */
  titleClassName: string;
  onPick: (item: SearchTrendItem) => void;
}) {
  const basis = formatTrendBasis(basedOn);
  return (
    <section className="mt-4 px-5" aria-labelledby="search-trend-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="search-trend-title" className={titleClassName}>
          요즘 뜨는 검색어
        </h2>
        <p className="shrink-0 text-xs text-gray-400">
          {basis ? `${basis} · 네이버 검색` : "네이버 검색"}
        </p>
      </div>
      <ol className="grid grid-flow-col grid-cols-2 grid-rows-[repeat(5,auto)] gap-x-5">
        {items.map((item) => (
          <li key={item.rank} className="min-w-0">
            <button
              type="button"
              onClick={() => onPick(item)}
              className="press-bg -mx-2 flex h-[42px] w-[calc(100%+16px)] items-center gap-2 rounded-xl px-2 text-left"
            >
              <span
                className={cn(
                  "w-5 shrink-0 text-sm font-bold tabular-nums",
                  item.rank <= 3 ? "text-primary" : "text-gray-900",
                )}
              >
                {item.rank}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-gray-900">{item.label}</span>
              <TrendChangeMark change={item.change} />
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
