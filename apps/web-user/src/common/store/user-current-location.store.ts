"use client";

import { create } from "zustand";
import { RegionMatchResult } from "@/apps/web-user/common/utils/region-match.util";
import { rememberLocationGranted } from "@/apps/web-user/common/utils/location-permission.util";

import type { RegionEntryPoint } from "@/apps/web-user/common/types/analytics.type";

interface UserCurrentLocationState {
  // 상태
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  selectedRegion: RegionMatchResult | null;

  /** 사용자가 「내 위치」「현재 위치로 설정」등으로 명시적으로 요청했는지 */
  isLocationRequestUserInitiated: boolean;
  /** 위치 권한 거부 안내 모달 */
  isLocationPermissionModalOpen: boolean;
  /** 위치를 받을 때마다 1씩 는다. "현재 위치로"가 새 위치를 받았는지(앱은 같은 주소면 주소가 안 바뀜) 가리는 데 쓴다 */
  locationSeq: number;
  /** 저장된 동네(localStorage)를 읽었는지. 읽기 전에는 동네 이름 대신 회색 막대, 목록은 거르기를 기다린다 */
  regionRestored: boolean;
  /** 동네 버튼 이름(region-label.util getRegionLabel). null이면 아직 모름 */
  regionLabel: string | null;
  /** 동네 고르기 창(앱 전체에 하나, RegionController). entryPoint는 기록용 어디서 열었는지 */
  regionSheet: { open: boolean; entryPoint: RegionEntryPoint };
  /** 창 밖에서 동네를 바꿔 달라는 요청(홈 빈 목록 "전체 지역 보기"). RegionController가 받아 처리한다 */
  regionChoiceRequest: {
    result: RegionMatchResult;
    entryPoint: RegionEntryPoint;
    seq: number;
  } | null;

  // 액션
  setLocation: (latitude: number, longitude: number) => void;
  setAddress: (address: string) => void;
  setSelectedRegion: (region: RegionMatchResult | null) => void;
  setRegionState: (state: { restored: boolean; label: string | null }) => void;
  openRegionSheet: (entryPoint: RegionEntryPoint) => void;
  closeRegionSheet: () => void;
  requestRegionChoice: (result: RegionMatchResult, entryPoint: RegionEntryPoint) => void;
  /** 처리한 요청을 지운다(RegionController가 다시 그려져도 옛 요청을 또 처리하지 않게) */
  clearRegionChoiceRequest: () => void;
  clearLocation: () => void;
  markLocationRequestUserInitiated: () => void;
  clearLocationRequestFlag: () => void;
  openLocationPermissionModal: () => void;
  closeLocationPermissionModal: () => void;
  /** 권한 거부/실패 처리 — user-initiated일 때만 모달 표시 */
  handleLocationRequestFailure: () => void;
}

/** 창 밖 동네 바꾸기 요청 번호(앱을 켜 둔 동안 계속 는다) */
let regionChoiceSeq = 0;

export const useUserCurrentLocationStore = create<UserCurrentLocationState>()((set, get) => ({
  // 초기 상태
  latitude: null,
  longitude: null,
  address: null,
  selectedRegion: null,
  isLocationRequestUserInitiated: false,
  isLocationPermissionModalOpen: false,
  locationSeq: 0,
  regionRestored: false,
  regionLabel: null,
  regionSheet: { open: false, entryPoint: "search" },
  regionChoiceRequest: null,

  // 위치 설정
  setLocation: (latitude: number, longitude: number) => {
    set((s) => ({ latitude, longitude, locationSeq: s.locationSeq + 1 }));
    // 위치는 GPS로만 들어온다(앱·브라우저·"현재 위치"). 받았으면 권한을 허용한 것이라 다음에는 묻지 않고 받는다
    rememberLocationGranted();
  },

  // 주소 설정
  setAddress: (address: string) => {
    set({ address });
  },

  // 선택 지역 설정
  setSelectedRegion: (region: RegionMatchResult | null) => {
    set({ selectedRegion: region });
  },

  setRegionState: ({ restored, label }) => {
    set({ regionRestored: restored, regionLabel: label });
  },

  openRegionSheet: (entryPoint) => {
    set({ regionSheet: { open: true, entryPoint } });
  },

  closeRegionSheet: () => {
    set((s) => ({ regionSheet: { ...s.regionSheet, open: false } }));
  },

  clearRegionChoiceRequest: () => {
    set({ regionChoiceRequest: null });
  },

  requestRegionChoice: (result, entryPoint) => {
    // 처리한 요청은 지워지므로(clearRegionChoiceRequest) 번호는 지운 값이 아니라 계속 느는 수로 매긴다.
    // 지운 값에서 이어 매기면 두 번째 요청도 1번이 되어 이미 처리한 것으로 보고 무시했다(홈 동네 칸 → "전체 지역 보기", 2026-11-30)
    regionChoiceSeq += 1;
    set({ regionChoiceRequest: { result, entryPoint, seq: regionChoiceSeq } });
  },

  // 위치 제거
  clearLocation: () => {
    set({
      latitude: null,
      longitude: null,
      address: null,
      selectedRegion: null,
    });
  },

  markLocationRequestUserInitiated: () => {
    set({ isLocationRequestUserInitiated: true });
  },

  clearLocationRequestFlag: () => {
    set({ isLocationRequestUserInitiated: false });
  },

  openLocationPermissionModal: () => {
    set({ isLocationPermissionModalOpen: true });
  },

  closeLocationPermissionModal: () => {
    set({ isLocationPermissionModalOpen: false });
  },

  handleLocationRequestFailure: () => {
    const { isLocationRequestUserInitiated } = get();
    set({ isLocationRequestUserInitiated: false });
    if (isLocationRequestUserInitiated) {
      set({ isLocationPermissionModalOpen: true });
    }
  },
}));
