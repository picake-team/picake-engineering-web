"use client";

import Link from "next/link";
import { EmptyState } from "@/apps/web-user/common/components/fallbacks/EmptyState";
import { ALL_REGIONS_RESULT, getQuoteRegion } from "@/apps/web-user/common/utils/region-label.util";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import type { RegionEntryPoint } from "@/apps/web-user/common/types/analytics.type";
import { buildQuoteNewHref } from "@/apps/web-user/features/quote/components/entry/QuoteEntry";

/**
 * 케이크 목록이 비었을 때. 홈 목록과 검색 화면(홈 동네 칸으로 들어온 케이크 목록)이 같이 쓴다.
 * - 고른 동네에 케이크가 없으면(`filtered`, 2026-11-28 결정 10-4): 그 동네 가게에 견적 물어보기 + "전체 지역 보기"
 *   (12-31 — 전에는 "전체 지역 보기"뿐이라 홈 동네 12칸이 모두 여기서 끝났다)
 * - 찾은 말에 맞는 케이크가 없으면(`searchTerm`): 그 말로 견적 물어보기(12-31 — 요즘 뜨는 "저당 케이크"처럼
 *   상품도 디자인도 없는 말)
 * - 그 밖에는 `emptyMessage`(기본 "등록된 상품이 없어요.")만
 */
export function RegionEmptyState({
  filtered,
  fill,
  entryPoint,
  emptyMessage = "등록된 상품이 없어요.",
  searchTerm,
}: {
  filtered: boolean;
  fill?: boolean;
  entryPoint: RegionEntryPoint;
  emptyMessage?: string;
  searchTerm?: string;
}) {
  const requestRegionChoice = useUserCurrentLocationStore((s) => s.requestRegionChoice);
  const quoteRegion = getQuoteRegion(useUserCurrentLocationStore((s) => s.selectedRegion));
  if (!filtered && !searchTerm) return <EmptyState message={emptyMessage} fill={fill} />;
  return (
    <EmptyState message={filtered ? "이 동네엔 아직 케이크가 없어요." : emptyMessage} fill={fill}>
      <div className="mt-4 flex flex-col items-center gap-2">
        <Link
          href={buildQuoteNewHref(entryPoint === "search" ? "SEARCH" : "HOME", {
            area: quoteRegion?.query,
            q: searchTerm,
          })}
          className="press flex h-[44px] items-center rounded-full bg-primary px-5 text-sm font-bold text-white"
        >
          {filtered
            ? `${quoteRegion?.name ?? "이 동네"} 가게에 견적 물어보기`
            : "가게에 견적 물어보기"}
        </Link>
        {filtered && (
          <button
            type="button"
            onClick={() => requestRegionChoice(ALL_REGIONS_RESULT, entryPoint)}
            className="press h-10 rounded-full border border-gray-100 px-4 text-sm font-bold text-gray-900"
          >
            전체 지역 보기
          </button>
        )}
      </div>
    </EmptyState>
  );
}
