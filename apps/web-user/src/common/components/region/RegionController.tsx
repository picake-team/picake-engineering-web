"use client";

/**
 * 동네(고른 동네·위치로 잡힌 동네)와 동네 고르기 창을 앱 전체에 하나로 둔다(2026-11-28 결정 10-1).
 * 전에는 머리줄(Header)이 이 일을 하면서 창·안내는 검색·main 머리줄에서만 그려, 머리줄이 없는 홈에서는 창을 열 수 없었다.
 * 이제 홈 검색창 안 동네 버튼과 검색 머리줄 동네 버튼이 같은 창·같은 값을 쓴다(store의 openRegionSheet).
 *
 * - 고른 동네는 localStorage(picake:selected-region)에 둔다. 위치로 잡힌 동네에 가게가 있으면 고른 게 없을 때 저장한다(예전과 같음)
 * - "전체 지역"을 고르면 그것도 저장해 위치로 잡힌 동네보다 앞선다(10-3)
 * - "현재 위치로 설정"에서 가게 없는 곳이면 30km 안 가게 있는 동네를 권하고, 없으면 창 없이 전체 지역 + 한 줄(2번 B).
 *   다른 화면에서 저절로 뜨던 "준비 중"·"오픈 알림" 창과 기본 "서울특별시 강남구"는 없앴다
 * - 동네를 바꾼 뒤 "위치 설정 중.."은 동네로 거르는 목록(상품·가게)을 다시 받을 때만 기다린다(2번 C)
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useIsFetching, useQueryClient, type Query } from "@tanstack/react-query";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import { useStoreRegions } from "@/apps/web-user/features/store/hooks/queries/useStoreRegions";
import {
  findNearestActiveRegion,
  matchAddressToRegion,
  type RegionMatchResult,
} from "@/apps/web-user/common/utils/region-match.util";
import {
  ALL_REGIONS_LABEL,
  getEffectiveRegion,
  getRegionLabel,
} from "@/apps/web-user/common/utils/region-label.util";
import {
  REGION_STORAGE_KEY,
  readStoredRegion,
} from "@/apps/web-user/common/utils/region-storage.util";
import { RegionSelectSheet } from "@/apps/web-user/common/components/headers/RegionSelectSheet";
import { Modal } from "@/apps/web-user/common/components/modals/Modal";
import { Toast } from "@/apps/web-user/common/components/toast/Toast";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { useAppPathname } from "@/apps/web-user/common/hooks/useAppPathname";

/** "현재 위치로"에서 가게 없는 곳일 때 권할 동네의 최대 거리(완주 9·익산 22·김제 24·진안 26km는 전주를 권하고 정읍·군산·남원은 안 권함) */
const NEARBY_REGION_MAX_KM = 30;
/** 동네를 바꾼 뒤 거르는 목록이 다시 받기를 시작하는지 볼 때까지 기다리는 시간 */
const REFETCH_START_WAIT_MS = 150;

/** 동네로 거르는 목록(상품·가게 목록) */
const isRegionFilteredQuery = (query: Query) =>
  query.queryKey[1] === "list" &&
  (query.queryKey[0] === "product" || query.queryKey[0] === "store");

/** 거르는 동네를 비교하는 값(없으면 전체) */
function regionFilterKey(region: RegionMatchResult | null): string {
  if (!region) return "all";
  return `${region.depth1Label}|${region.label}|${(region.selectedLabels ?? []).join(",")}`;
}

function writeStoredRegion(result: RegionMatchResult | null) {
  try {
    if (result) window.localStorage.setItem(REGION_STORAGE_KEY, JSON.stringify(result));
    else window.localStorage.removeItem(REGION_STORAGE_KEY);
  } catch {
    /* 저장소를 못 써도 이번 화면에서는 바뀐다 */
  }
}

export function RegionController() {
  const address = useUserCurrentLocationStore((s) => s.address);
  const setSelectedRegion = useUserCurrentLocationStore((s) => s.setSelectedRegion);
  const setRegionState = useUserCurrentLocationStore((s) => s.setRegionState);
  const regionSheet = useUserCurrentLocationStore((s) => s.regionSheet);
  const closeRegionSheet = useUserCurrentLocationStore((s) => s.closeRegionSheet);
  const regionChoiceRequest = useUserCurrentLocationStore((s) => s.regionChoiceRequest);
  const clearRegionChoiceRequest = useUserCurrentLocationStore((s) => s.clearRegionChoiceRequest);
  const { data: regionsData, isError: isRegionsError, refetch: refetchRegions } = useStoreRegions();
  const pathname = useAppPathname();
  const queryClient = useQueryClient();

  // 고른 동네(저장값). 읽기 전에는 restored=false
  const [chosen, setChosen] = useState<RegionMatchResult | null>(null);
  const [restored, setRestored] = useState(false);
  const [nearbySuggestion, setNearbySuggestion] = useState<RegionMatchResult | null>(null);
  const [regionToast, setRegionToast] = useState<"loading" | "done" | null>(null);
  const [showNoStoreToast, setShowNoStoreToast] = useState(false);
  const [showRegionsErrorToast, setShowRegionsErrorToast] = useState(false);

  const matchResult = useMemo(() => {
    if (!address || !regionsData?.regions) return null;
    return matchAddressToRegion(address, regionsData.regions);
  }, [address, regionsData]);

  // 처음 들어오면 저장된 동네를 읽는다
  useEffect(() => {
    setChosen(readStoredRegion());
    setRestored(true);
  }, []);

  // 위치로 잡힌 동네에 가게가 있고 고른 동네가 없으면 저장(예전과 같음: 다음에 들어와도 그 동네로)
  useEffect(() => {
    if (restored && !chosen && matchResult && matchResult.storeCount > 0) {
      writeStoredRegion(matchResult);
    }
  }, [restored, chosen, matchResult]);

  // 거르는 동네·동네 이름을 store에 둔다(목록은 useRegionFilter, 이름은 홈·검색 동네 버튼이 읽는다)
  const regionsFailed = isRegionsError && !regionsData;
  const effectiveRegion = getEffectiveRegion(chosen, matchResult);
  const label = getRegionLabel({ restored, chosen, matched: matchResult, regionsFailed });
  useEffect(() => {
    setSelectedRegion(regionsFailed ? null : effectiveRegion);
    // "전체 지역"을 고른 사람은 거를 값이 없어 동네 목록을 기다리지 않는다
    setRegionState({
      restored: restored && (!!regionsData || isRegionsError || !!chosen?.isAll),
      label,
    });
  }, [
    effectiveRegion,
    label,
    restored,
    chosen,
    regionsData,
    isRegionsError,
    regionsFailed,
    setSelectedRegion,
    setRegionState,
  ]);

  // 동네 목록을 못 받았으면 창을 열 수 없다: 열린 표시를 지우고 다시 받으며 한 줄로 알린다
  // (열린 표시가 남으면 나중에 목록이 오는 순간 다른 화면에서 창이 저절로 뜬다)
  useEffect(() => {
    if (!regionSheet.open || regionsData?.regions || !isRegionsError) return;
    closeRegionSheet();
    setShowRegionsErrorToast(true);
    void refetchRegions();
  }, [regionSheet.open, regionsData, isRegionsError, closeRegionSheet, refetchRegions]);

  // 화면을 옮기면(안드로이드 뒤로 가기 등) 창을 닫는다 — 창은 앱 전체에 하나라 머리줄이 바뀌어도 남아 있었다
  useEffect(() => {
    closeRegionSheet();
  }, [pathname, closeRegionSheet]);

  // 동네를 바꾼 뒤 "위치 설정 중.." — 거르는 목록을 다시 받을 때만 기다리고, 받는 게 없으면 바로 끝
  const regionFetching = useIsFetching({ predicate: isRegionFilteredQuery });
  const changingRef = useRef(false);
  const sawRefetchRef = useRef(false);
  useEffect(() => {
    if (!changingRef.current) return;
    if (regionFetching > 0) {
      sawRefetchRef.current = true;
      return;
    }
    if (sawRefetchRef.current) {
      changingRef.current = false;
      setRegionToast("done");
    }
  }, [regionFetching]);

  const startRegionChange = () => {
    changingRef.current = true;
    sawRefetchRef.current = false;
    setRegionToast("loading");
    window.setTimeout(() => {
      if (!changingRef.current || sawRefetchRef.current) return;
      if (queryClient.isFetching({ predicate: isRegionFilteredQuery }) > 0) {
        sawRefetchRef.current = true;
        return;
      }
      changingRef.current = false;
      setRegionToast("done");
    }, REFETCH_START_WAIT_MS);
  };

  /** 동네를 정한다(창에서 고름·가까운 동네 보기). null이면 고른 동네를 지우고 위치를 따른다. silent면 "위치 설정 중" 없이 */
  const applyRegion = (next: RegionMatchResult | null, { silent = false } = {}) => {
    // 이름이 같아도("강남구 외 1곳") 거르는 동네가 바뀌면 다시 받으니, 거르는 값으로 비교한다
    const nextKey = regionFilterKey(getEffectiveRegion(next, matchResult));
    if (!silent && nextKey !== regionFilterKey(effectiveRegion)) startRegionChange();
    setChosen(next);
    writeStoredRegion(next);
  };

  const handleSelect = (result: RegionMatchResult, entryPoint = regionSheet.entryPoint) => {
    applyRegion(result);
    const selectedRegions = result.isAll
      ? [ALL_REGIONS_LABEL]
      : result.selectedLabels?.length
        ? result.selectedLabels
        : [result.label];
    trackEvent("success_location_change", {
      selected_regions: selectedRegions.join(","),
      region_count: result.isAll ? 0 : selectedRegions.length,
      entry_point: entryPoint,
    });
  };

  // 창 밖에서 온 요청(홈 빈 목록 "전체 지역 보기")
  const handledRequestSeqRef = useRef(0);
  useEffect(() => {
    if (!regionChoiceRequest || regionChoiceRequest.seq === handledRequestSeqRef.current) return;
    handledRequestSeqRef.current = regionChoiceRequest.seq;
    handleSelect(regionChoiceRequest.result, regionChoiceRequest.entryPoint);
    clearRegionChoiceRequest();
  }, [regionChoiceRequest]);

  // "현재 위치로 설정"으로 잡힌 곳에 가게가 없을 때: 30km 안에 가게 있는 동네가 있으면 권하고, 없으면 전체 지역 + 한 줄
  const handleGpsNoStore = (
    result: RegionMatchResult | null,
    position: { latitude: number; longitude: number },
  ) => {
    const nearest = regionsData?.regions
      ? findNearestActiveRegion(
          regionsData.regions,
          result?.depth1Label ?? "",
          position.latitude,
          position.longitude,
          NEARBY_REGION_MAX_KM,
        )
      : null;
    if (nearest) {
      setNearbySuggestion(nearest);
      return;
    }
    // 위치를 따르게 고른 동네를 지운다(지금 위치엔 가게가 없어 이름은 "전체 지역")
    applyRegion(null, { silent: true });
    setShowNoStoreToast(true);
    trackEvent("success_location_change", {
      selected_regions: ALL_REGIONS_LABEL,
      region_count: 0,
      entry_point: regionSheet.entryPoint,
    });
  };

  return (
    <>
      {regionsData?.regions && (
        <RegionSelectSheet
          isOpen={regionSheet.open}
          onClose={closeRegionSheet}
          regions={regionsData.regions}
          currentResult={chosen ?? matchResult}
          onSelect={(result) => handleSelect(result)}
          onGpsNoStore={handleGpsNoStore}
        />
      )}

      <Modal
        isOpen={!!nearbySuggestion}
        onClose={() => setNearbySuggestion(null)}
        title={`가까운 ${nearbySuggestion?.label ?? ""}에서 찾아볼까요?`}
        confirmText={`${nearbySuggestion?.label ?? ""} 보기`}
        confirmVariant="primary"
        cancelText="닫기"
        cancelVariant="outline"
        onConfirm={() => {
          if (nearbySuggestion) {
            applyRegion({
              ...nearbySuggestion,
              selectedLabels: nearbySuggestion.selectedLabels ?? [nearbySuggestion.label],
            });
            trackEvent("success_location_change", {
              selected_regions: nearbySuggestion.label,
              region_count: 1,
              entry_point: regionSheet.entryPoint,
            });
          }
          setNearbySuggestion(null);
        }}
        onCancel={() => {
          // 고른 동네 없이 위치를 따르는 중이면 저장값도 지금(가게 없는 위치 = 전체 지역)에 맞춘다
          // (위치로 저장해 둔 옛 동네가 남아 다음에 들어오면 그 동네로 열리던 것)
          if (!chosen) writeStoredRegion(null);
          setNearbySuggestion(null);
        }}
      />

      {regionToast === "loading" && (
        <Toast
          message="동네를 바꾸는 중…"
          showSpinner
          spinnerClassName="text-white"
          variant="column"
          position="center"
          duration={10000}
          onClose={() => {
            changingRef.current = false;
            setRegionToast(null);
          }}
        />
      )}
      {regionToast === "done" && (
        <Toast
          message="설정완료"
          iconName="checkCircle"
          iconClassName="text-green-400"
          variant="column"
          position="center"
          duration={1500}
          onClose={() => setRegionToast(null)}
        />
      )}
      {showRegionsErrorToast && (
        <Toast
          message="동네 목록을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요"
          duration={2500}
          onClose={() => setShowRegionsErrorToast(false)}
        />
      )}
      {showNoStoreToast && (
        <Toast
          message="근처에 아직 가게가 없어 전체 지역으로 보여 드려요"
          duration={2500}
          onClose={() => setShowNoStoreToast(false)}
        />
      )}
    </>
  );
}
