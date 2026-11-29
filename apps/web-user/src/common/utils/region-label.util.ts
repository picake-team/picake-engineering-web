import type { RegionMatchResult } from "@/apps/web-user/common/utils/region-match.util";

/** 동네로 거르지 않고 모든 동네 가게를 볼 때의 이름 */
export const ALL_REGIONS_LABEL = "전체 지역";

/**
 * 손님이 동네 창에서 "전체 지역"을 고른 값(2026-11-28 운영자 결정 10-3).
 * 저장해 두면 위치로 잡힌 동네(예: 전주)보다 앞서, 다음에 들어와도 다시 저절로 걸러지지 않는다.
 */
export const ALL_REGIONS_RESULT: RegionMatchResult = {
  label: ALL_REGIONS_LABEL,
  storeCount: 0,
  depth1Label: "",
  isAll: true,
};

export function isAllRegions(result: RegionMatchResult | null | undefined): boolean {
  return !!result?.isAll;
}

/**
 * 목록을 거를 동네: 고른 동네("전체 지역"이면 거르지 않음) → 없으면 위치로 잡힌 동네 중 가게가 있는 곳 → 없으면 거르지 않음
 */
export function getEffectiveRegion(
  chosen: RegionMatchResult | null,
  matched: RegionMatchResult | null,
): RegionMatchResult | null {
  if (chosen) return chosen.isAll ? null : chosen;
  return matched && matched.storeCount > 0 ? matched : null;
}

/**
 * 동네 버튼에 보일 이름(2026-11-28 결정 2번 A). null이면 아직 저장된 동네를 읽기 전이라 회색 막대로 보인다.
 * - 고른 동네가 있으면 그 이름. 단 동네 목록을 못 불러와 거르지 못하면 결과가 모든 동네에서 나오므로 "전체 지역"
 * - 위치로 잡힌 동네에 가게가 있으면 그 이름
 * - 나머지(위치 없음·가게 없는 동네)는 "전체 지역"
 */
export function getRegionLabel({
  restored,
  chosen,
  matched,
  regionsFailed,
}: {
  /** 저장된 동네를 읽었는지 */
  restored: boolean;
  chosen: RegionMatchResult | null;
  matched: RegionMatchResult | null;
  /** 동네 목록을 못 불러옴(거를 수 없음) */
  regionsFailed: boolean;
}): string | null {
  if (!restored) return null;
  if (chosen) return chosen.isAll || regionsFailed ? ALL_REGIONS_LABEL : chosen.label;
  if (matched && matched.storeCount > 0) return matched.label;
  return ALL_REGIONS_LABEL;
}
