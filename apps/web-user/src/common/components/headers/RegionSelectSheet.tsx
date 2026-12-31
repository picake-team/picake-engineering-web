"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Button } from "@/apps/web-user/common/components/buttons/Button";
import {
  matchAddressToRegion,
  RegionMatchResult,
} from "@/apps/web-user/common/utils/region-match.util";
import { RegionData } from "@/apps/web-user/features/store/types/region.type";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import { reverseGeocode } from "@/apps/web-user/common/utils/kakao-geocode.util";
import { requestCurrentPosition } from "@/apps/web-user/common/utils/current-position.util";
import {
  ALL_REGIONS_LABEL,
  ALL_REGIONS_RESULT,
} from "@/apps/web-user/common/utils/region-label.util";
import { Icon } from "@/apps/web-user/common/components/icons";
import { useEscapeKey } from "@/apps/web-user/common/hooks/useEscapeKey";
import { usePageScrollLock } from "@/apps/web-user/common/hooks/usePageScrollLock";
import { buildQuoteNewHref } from "@/apps/web-user/features/quote/components/entry/QuoteEntry";

interface RegionSelectSheetProps {
  isOpen: boolean;
  onClose: () => void;
  regions: RegionData[];
  currentResult: RegionMatchResult | null;
  onSelect: (result: RegionMatchResult) => void;
  /**
   * "현재 위치로 설정"으로 잡힌 곳에 가게가 없을 때(못 맞춘 주소면 result null). 상위(RegionController)가
   * 30km 안 가게 있는 동네를 권하거나 전체 지역으로 둔다
   */
  onGpsNoStore?: (
    result: RegionMatchResult | null,
    position: { latitude: number; longitude: number },
  ) => void;
}

/** 왼쪽 맨 위 "전체 지역" 칸(동네로 거르지 않기, 2026-11-28 결정 10-3) */
const ALL_KEY = "__all__";

export function RegionSelectSheet({
  isOpen,
  onClose,
  regions,
  currentResult,
  onSelect,
  onGpsNoStore,
}: RegionSelectSheetProps) {
  const setAddress = useUserCurrentLocationStore((s) => s.setAddress);
  const quoteEntry = useUserCurrentLocationStore((s) =>
    s.regionSheet.entryPoint === "search" ? "SEARCH" : "HOME",
  );
  const [isWaitingForLocation, setIsWaitingForLocation] = useState(false);
  // "현재 위치로 설정"으로 위치를 못 받았을 때 한 줄(창은 그대로, 손으로 고를 수 있다)
  const [locationNotFound, setLocationNotFound] = useState(false);
  // "현재 위치로 설정" 요청 번호. 창을 닫으면 올려서 기다리던 결과를 버린다
  const locationRequestIdRef = useRef(0);

  const listableRegions = regions.filter((r) => {
    if (r.depth1.label === "전국") return false;
    return r.depth2.some((d) => d.label !== "전지역" && d.storeCount > 0);
  });

  // 지금 고른 값이 전체 지역이거나 아직 없으면(위치로 잡힌 동네에 가게가 없음 등) 왼쪽 "전체 지역"부터
  const initialDepth1Of = (result: RegionMatchResult | null) =>
    !result || result.isAll || result.storeCount === 0 ? ALL_KEY : result.depth1Label;
  const [selectedDepth1, setSelectedDepth1] = useState(() => initialDepth1Of(currentResult));
  // depth1별 체크 상태를 따로 보관. depth1 탭 전환 시 다른 탭의 체크가 유지되도록.
  const [checkedByDepth1, setCheckedByDepth1] = useState<Map<string, Set<string>>>(new Map());
  const [initialState, setInitialState] = useState<{
    depth1: string;
    checkedByDepth1: Map<string, Set<string>>;
  }>({ depth1: "", checkedByDepth1: new Map() });

  // 시트가 열릴 때 초기 상태 세팅
  useEffect(() => {
    if (!isOpen) return;
    setLocationNotFound(false);
    const initialDepth1 = initialDepth1Of(currentResult);
    setSelectedDepth1(initialDepth1);

    const region = listableRegions.find((r) => r.depth1.label === initialDepth1);
    const activeItems =
      region?.depth2.filter((d) => d.label !== "전지역" && d.storeCount > 0) ?? [];

    let initialLabels: Set<string>;
    if (currentResult?.depth1Label === initialDepth1) {
      if (
        currentResult.label === currentResult.depth1Label ||
        currentResult.label === `${currentResult.depth1Label} 전지역`
      ) {
        // 전지역 선택 → 현재 활성 구 전체 체크
        initialLabels = new Set(activeItems.map((d) => d.label));
      } else if (currentResult.selectedLabels && currentResult.selectedLabels.length > 0) {
        // 실제 선택된 구 목록으로 복원 (다중 선택). 현재 활성 구에 남아있는 것만.
        const activeSet = new Set(activeItems.map((d) => d.label));
        initialLabels = new Set(currentResult.selectedLabels.filter((l) => activeSet.has(l)));
      } else {
        // 폴백: 레거시 저장값(단일 label). 지금 가게가 없는 구면 체크하지 않는다(선택완료에서 멈추던 것)
        const activeSet = new Set(activeItems.map((d) => d.label));
        initialLabels = new Set(activeSet.has(currentResult.label) ? [currentResult.label] : []);
      }
    } else {
      initialLabels = new Set();
    }

    const initialMap = new Map<string, Set<string>>();
    if (initialLabels.size > 0) {
      initialMap.set(initialDepth1, initialLabels);
    }
    setCheckedByDepth1(initialMap);
    setInitialState({
      depth1: initialDepth1,
      checkedByDepth1: new Map(Array.from(initialMap.entries()).map(([k, v]) => [k, new Set(v)])),
    });
  }, [isOpen]);

  // 뒤 화면 스크롤 방지
  usePageScrollLock(isOpen);
  useEscapeKey(isOpen, onClose);

  // 창이 닫히면 기다리던 위치 결과를 버리고 버튼을 푼다
  useEffect(() => {
    if (isOpen) return;
    locationRequestIdRef.current += 1;
    setIsWaitingForLocation(false);
  }, [isOpen]);

  // "현재 위치로 설정" 결과 처리 — 가게 있는 동네면 그 동네로, 아니면 상위(RegionController)가 권하거나 전체 지역으로
  const processMatchResult = (
    result: RegionMatchResult | null,
    position: { latitude: number; longitude: number },
  ) => {
    if (result && result.storeCount > 0) {
      onSelect(result);
    } else {
      onGpsNoStore?.(result, position);
    }
    onClose();
  };

  const getActiveItems = (depth1Label: string) => {
    const region = listableRegions.find((r) => r.depth1.label === depth1Label);
    return region?.depth2.filter((d) => d.label !== "전지역" && d.storeCount > 0) ?? [];
  };

  const getCheckedLabels = (depth1Label: string): Set<string> =>
    checkedByDepth1.get(depth1Label) ?? new Set<string>();

  const isAllCheckedForDepth1 = (depth1Label: string): boolean => {
    const items = getActiveItems(depth1Label);
    const checks = getCheckedLabels(depth1Label);
    return items.length > 0 && checks.size === items.length;
  };

  const isAllPicked = selectedDepth1 === ALL_KEY;
  const currentActiveItems = getActiveItems(selectedDepth1);
  const currentCheckedLabels = getCheckedLabels(selectedDepth1);
  const showAllRegion = currentActiveItems.length >= 2;
  const isAllChecked = isAllCheckedForDepth1(selectedDepth1);

  // 위치를 기다리는 동안 손으로 고르기 시작하면 그만 기다린다 — 늦게 온 위치가 고르던 것을 덮고 창을 닫아
  // 버렸다(12-08 손님이 7초 기다리며 고르던 중, 12-23 검토. 견적 "받을 동네"와 같은 규칙)
  const stopWaitingForLocation = () => {
    locationRequestIdRef.current += 1;
    setIsWaitingForLocation(false);
  };

  const handleDepth1Change = (depth1Label: string) => {
    stopWaitingForLocation();
    // 같은 depth1을 다시 눌렀을 때 체크 상태(ALL 배지 포함)가 리셋되지 않도록 가드.
    if (depth1Label === selectedDepth1) return;
    // 탭만 전환 — 다른 depth1의 체크는 그대로 유지.
    setSelectedDepth1(depth1Label);
  };

  // 새로 체크가 발생한 depth1만 남기고 다른 depth1의 체크를 모두 비움.
  // (단일 depth1만 동시에 체크 유지하는 규칙. 탭 전환만으론 안 비움, 다른 depth1에서 새 체크가 발생할 때 비움.)
  const handleAllRegionToggle = () => {
    stopWaitingForLocation();
    if (isAllChecked) {
      setCheckedByDepth1((prev) => {
        const next = new Map(prev);
        next.delete(selectedDepth1);
        return next;
      });
    } else {
      const onlyCurrent = new Map<string, Set<string>>();
      onlyCurrent.set(selectedDepth1, new Set(currentActiveItems.map((d) => d.label)));
      setCheckedByDepth1(onlyCurrent);
    }
  };

  const handleDepth2Toggle = (label: string) => {
    stopWaitingForLocation();
    setCheckedByDepth1((prev) => {
      const currentSet = prev.get(selectedDepth1) ?? new Set<string>();
      const isUnchecking = currentSet.has(label);
      if (isUnchecking) {
        // 같은 depth1에서 해제 — 다른 depth1엔 영향 없음
        const next = new Map(prev);
        const newSet = new Set(currentSet);
        newSet.delete(label);
        if (newSet.size === 0) {
          next.delete(selectedDepth1);
        } else {
          next.set(selectedDepth1, newSet);
        }
        return next;
      }
      // 새로 체크 — 다른 depth1의 체크 전부 비우고 현재 depth1에만 set
      const newSet = new Set(currentSet);
      newSet.add(label);
      const next = new Map<string, Set<string>>();
      next.set(selectedDepth1, newSet);
      return next;
    });
  };

  // 앱·웹 모두 새 위치를 받으면 같은 주소여도 바로 처리하고, 못 받으면 한 줄 안내 + 버튼을 푼다(결정 2번 D).
  // 위치를 묻는 것은 손님이 이 버튼을 누를 때뿐이다(11-16 규칙)
  const handleSetCurrentLocation = async () => {
    const requestId = ++locationRequestIdRef.current;
    setLocationNotFound(false);
    setIsWaitingForLocation(true);
    const position = await requestCurrentPosition();
    // 기다리는 동안 창을 닫았거나 다시 눌렀으면 이 결과는 버린다(늦게 온 위치가 고른 동네를 덮지 않게)
    if (requestId !== locationRequestIdRef.current) return;
    if (!position) {
      setIsWaitingForLocation(false);
      // 거부했으면 위치 설정 안내 창이 따로 뜬다
      if (!useUserCurrentLocationStore.getState().isLocationPermissionModalOpen) {
        setLocationNotFound(true);
      }
      return;
    }
    const addr = await reverseGeocode(position.latitude, position.longitude);
    if (requestId !== locationRequestIdRef.current) return;
    setIsWaitingForLocation(false);
    if (!addr) {
      setLocationNotFound(true);
      return;
    }
    setAddress(addr);
    processMatchResult(matchAddressToRegion(addr, regions), position);
  };

  const handleConfirm = () => {
    if (isAllPicked) {
      onSelect(ALL_REGIONS_RESULT);
      onClose();
      return;
    }
    if (currentCheckedLabels.size === 0) {
      onClose();
      return;
    }
    // 실제 선택된 구 목록. 표시용 label과 별개로 보관해 재진입 복원·필터에 사용.
    const selectedLabels = Array.from(currentCheckedLabels);
    if (isAllChecked) {
      const totalStoreCount = currentActiveItems.reduce((sum, d) => sum + d.storeCount, 0);
      onSelect({
        label: `${selectedDepth1} 전지역`,
        storeCount: totalStoreCount,
        depth1Label: selectedDepth1,
        selectedLabels,
      });
    } else if (currentCheckedLabels.size === 1) {
      const label = selectedLabels[0];
      const item = currentActiveItems.find((d) => d.label === label)!;
      onSelect({
        label: item.label,
        storeCount: item.storeCount,
        depth1Label: selectedDepth1,
        selectedLabels,
      });
    } else {
      const selectedItems = currentActiveItems.filter((d) => currentCheckedLabels.has(d.label));
      const totalStoreCount = selectedItems.reduce((sum, d) => sum + d.storeCount, 0);
      onSelect({
        label: `${selectedItems[0].label} 외 ${selectedItems.length - 1}곳`,
        storeCount: totalStoreCount,
        depth1Label: selectedDepth1,
        selectedLabels,
      });
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="지역 설정"
      className="fixed inset-0 z-sheet-top flex flex-col bg-white max-w-[638px] mx-auto"
    >
      {/* 헤더 */}
      <div className="h-[52px] shrink-0 flex items-center justify-between px-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center justify-center border-none bg-transparent text-gray-900 cursor-pointer p-0"
            aria-label="뒤로가기"
          >
            <Icon name="chevronLeft" width={24} height={24} className="text-gray-900" />
          </button>
          <h2 className="font-bold text-gray-900">지역 설정</h2>
        </div>
        <button
          type="button"
          onClick={() => void handleSetCurrentLocation()}
          disabled={isWaitingForLocation}
          aria-busy={isWaitingForLocation}
          className="flex h-10 items-center gap-1 disabled:opacity-50"
        >
          <Icon name="currentLocation" width={16} height={16} className="text-gray-600" />
          <span className="text-xs font-bold text-gray-600">
            {isWaitingForLocation ? "위치 찾는 중" : "현재 위치로 설정"}
          </span>
        </button>
      </div>
      {locationNotFound && (
        <p role="status" className="shrink-0 px-5 pb-2 text-right text-xs text-gray-500">
          지금 위치를 찾지 못했어요
        </p>
      )}

      {/* 본문 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 좌측: depth1 목록 */}
        <div className="w-[120px] shrink-0 overflow-y-auto bg-gray-50">
          <button
            type="button"
            onClick={() => handleDepth1Change(ALL_KEY)}
            aria-pressed={isAllPicked}
            className={clsx(
              "w-full px-6 h-[52px] text-sm text-left text-gray-900 transition-colors flex items-center justify-between gap-1 border-b border-gray-100",
              isAllPicked ? "bg-white font-bold" : "font-medium",
            )}
          >
            <span className="truncate">{ALL_REGIONS_LABEL}</span>
          </button>
          {listableRegions.map((region) => {
            const isSelected = region.depth1.label === selectedDepth1;
            const checkedCount = getCheckedLabels(region.depth1.label).size;
            const isAll = isAllCheckedForDepth1(region.depth1.label);

            return (
              <button
                key={region.depth1.label}
                type="button"
                onClick={() => handleDepth1Change(region.depth1.label)}
                className={clsx(
                  "w-full px-6 h-[52px] text-sm text-left text-gray-900 transition-colors flex items-center justify-between gap-1 border-b border-gray-100",
                  isSelected ? "bg-white font-bold" : "font-medium",
                )}
              >
                <span className="truncate">{region.depth1.label}</span>
                {checkedCount > 0 && (
                  <span className="text-sm shrink-0 text-primary">
                    {isAll ? "ALL" : checkedCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 우측: depth2 목록 */}
        <div className="flex-1 overflow-y-auto">
          {isAllPicked && (
            <div className="w-full flex items-center justify-between px-6 h-[52px] text-sm text-gray-900 font-bold">
              <span>{ALL_REGIONS_LABEL}</span>
              <Icon name="check" width={16} height={16} className="text-primary" />
            </div>
          )}
          {!isAllPicked && showAllRegion && (
            <button
              type="button"
              onClick={handleAllRegionToggle}
              className="w-full flex items-center justify-between px-6 h-[52px] text-sm text-gray-900 font-bold transition-colors"
            >
              <span>전지역</span>
              {isAllChecked && (
                <Icon name="check" width={16} height={16} className="text-primary" />
              )}
            </button>
          )}

          {!isAllPicked &&
            currentActiveItems.map((item) => {
              const isChecked = currentCheckedLabels.has(item.label);
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleDepth2Toggle(item.label)}
                  className="w-full flex items-center justify-between px-6 h-[52px] text-sm text-gray-900 font-bold transition-colors"
                >
                  <span>{item.label}</span>
                  {isChecked && (
                    <Icon name="check" width={16} height={16} className="text-primary" />
                  )}
                </button>
              );
            })}
        </div>
      </div>

      {/* 가게가 있는 동네만 보이는 창이라, 찾는 동네가 없으면 그 동네에 견적을 물어보게(12-31) */}
      <div className="flex h-[56px] shrink-0 items-center justify-between border-t border-gray-100 px-5">
        <span className="text-sm text-gray-700">찾는 동네가 없나요?</span>
        <Link
          href={buildQuoteNewHref(quoteEntry)}
          onClick={onClose}
          className="flex h-full items-center text-sm font-bold text-primary"
        >
          그 동네에 견적 물어보기 ›
        </Link>
      </div>

      {/* 푸터 */}
      <div className="shrink-0 px-5 py-4 border-t border-gray-100 flex gap-2">
        <span style={{ flex: 3 }}>
          <Button
            variant="outline"
            onClick={() => {
              stopWaitingForLocation();
              setSelectedDepth1(initialState.depth1);
              setCheckedByDepth1(
                new Map(
                  Array.from(initialState.checkedByDepth1.entries()).map(([k, v]) => [
                    k,
                    new Set(v),
                  ]),
                ),
              );
            }}
            className="flex items-center justify-center gap-[6px]"
          >
            <Icon name="reset" width={20} height={20} className="text-gray-900" />
            초기화
          </Button>
        </span>
        <span style={{ flex: 7 }}>
          <Button
            variant="primary"
            onClick={handleConfirm}
            disabled={!isAllPicked && currentCheckedLabels.size === 0}
          >
            선택완료
          </Button>
        </span>
      </div>
    </div>
  );
}
