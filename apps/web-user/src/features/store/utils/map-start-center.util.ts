import { REGION_COORDINATES } from "@/apps/web-user/common/constants/region-coordinates.constant";
import type { RegionMatchResult } from "@/apps/web-user/common/utils/region-match.util";
import { calculateDistance } from "@/apps/web-user/common/utils/distance.util";
import type { RegionData } from "@/apps/web-user/features/store/types/region.type";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";
import { isInMapBox, type MapBox } from "@/apps/web-user/features/store/utils/map.util";

type LatLng = { lat: number; lng: number };

/** 가게가 가장 많은 동네(구·군)의 가운데. depth1을 주면 그 시·도 안에서만 */
function mostStoresCenter(regions: RegionData[], depth1Label?: string): LatLng | null {
  let best: { center: LatLng; count: number } | null = null;
  for (const region of regions) {
    if (region.depth1.label === "전국") continue;
    if (depth1Label && region.depth1.label !== depth1Label) continue;
    const coords = REGION_COORDINATES[region.depth1.label];
    if (!coords) continue;
    for (const d of region.depth2) {
      if (d.label === "전지역" || d.storeCount <= 0 || !coords[d.label]) continue;
      if (!best || d.storeCount > best.count)
        best = { center: coords[d.label], count: d.storeCount };
    }
  }
  return best?.center ?? null;
}

/**
 * 내 위치를 모를 때 지도를 열 자리(2026-11-28 결정 18번): 고른 동네 가운데 → 없으면(전체 지역) 우리 가게가 가장 많은 동네
 * → 동네 목록도 못 불러오면 null(부르는 쪽이 기본값 강남구). 내 위치가 있으면 부르는 쪽이 먼저 내 위치를 쓴다.
 * 여러 동네를 골랐으면 첫 동네, "○○ 전지역"이면 그 시·도에서 가게가 가장 많은 동네.
 */
export function pickMapStartCenter(
  chosen: RegionMatchResult | null,
  regions: RegionData[] | undefined,
): LatLng | null {
  if (chosen && !chosen.isAll) {
    const coords = REGION_COORDINATES[chosen.depth1Label];
    if (coords) {
      const isWhole =
        chosen.label === chosen.depth1Label || chosen.label === `${chosen.depth1Label} 전지역`;
      if (isWhole) {
        const center = regions ? mostStoresCenter(regions, chosen.depth1Label) : null;
        if (center) return center;
        const first = Object.values(coords)[0];
        if (first) return first;
      } else {
        const label = chosen.selectedLabels?.[0] ?? chosen.label;
        if (coords[label]) return coords[label];
      }
    }
  }
  return regions ? mostStoresCenter(regions) : null;
}

/** 처음 자리에서 가장 가까운 가게가 이보다 멀면 지도를 그대로 둔다 */
const REACH_KM = 30;

/**
 * 지도를 처음 연 자리에 입점 가게가 하나도 안 보일 때 같이 보여 줄 가장 가까운 가게(2027-01-02).
 * 동네 가운데(시청)에서 열려 3km 떨어진 가게가 안 보이던 것. 이미 보이거나 30km보다 멀면 null
 */
export function pickStoreToReach(
  stores: readonly StoreInfo[],
  center: LatLng,
  box: MapBox,
): StoreInfo | null {
  let nearest: { store: StoreInfo; km: number } | null = null;
  for (const store of stores) {
    if (store.latitude == null || store.longitude == null) continue;
    if (isInMapBox(box, store.latitude, store.longitude)) return null;
    const km = calculateDistance(center.lat, center.lng, store.latitude, store.longitude);
    if (!nearest || km < nearest.km) nearest = { store, km };
  }
  return nearest && nearest.km <= REACH_KM ? nearest.store : null;
}

/** 가운데를 그대로 둔 채 그 자리가 화면 안쪽(가장자리 4분의 1은 비움)에 들어오려면 지도를 몇 칸 넓혀야 하는지 */
export function levelsToShow(box: MapBox, center: LatLng, target: LatLng): number {
  const inner = 0.75 / 2;
  const ratio = Math.max(
    Math.abs(target.lat - center.lat) / ((box.maxLat - box.minLat) * inner),
    Math.abs(target.lng - center.lng) / ((box.maxLng - box.minLng) * inner),
  );
  return ratio > 1 ? Math.ceil(Math.log2(ratio)) : 0;
}
