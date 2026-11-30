"use client";

import { EmptyState } from "@/apps/web-user/common/components/fallbacks/EmptyState";
import { ALL_REGIONS_RESULT } from "@/apps/web-user/common/utils/region-label.util";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import type { RegionEntryPoint } from "@/apps/web-user/common/types/analytics.type";

/**
 * 고른 동네에 케이크가 없을 때(2026-11-28 결정 10-4): 빈 화면 부품 + "전체 지역 보기".
 * 동네로 거르지 않는 중이면 `emptyMessage`(기본 "등록된 상품이 없어요.")만.
 * 홈 목록과 검색 화면(홈 동네 칸으로 들어온 케이크 목록)이 같이 쓴다
 */
export function RegionEmptyState({
  filtered,
  fill,
  entryPoint,
  emptyMessage = "등록된 상품이 없어요.",
}: {
  filtered: boolean;
  fill?: boolean;
  entryPoint: RegionEntryPoint;
  emptyMessage?: string;
}) {
  const requestRegionChoice = useUserCurrentLocationStore((s) => s.requestRegionChoice);
  if (!filtered) return <EmptyState message={emptyMessage} fill={fill} />;
  return (
    <EmptyState message="이 동네엔 아직 케이크가 없어요." fill={fill}>
      <button
        type="button"
        onClick={() => requestRegionChoice(ALL_REGIONS_RESULT, entryPoint)}
        className="press mt-4 h-10 rounded-full border border-gray-100 px-4 text-sm font-bold text-gray-900"
      >
        전체 지역 보기
      </button>
    </EmptyState>
  );
}
