"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  QUOTE_DEFAULT_DISTANCE,
  QUOTE_DRAFT_STORAGE_KEY,
  type QuoteDistance,
} from "@/apps/web-user/features/quote/constants/quote.constant";
import type { DesignPart } from "@/apps/web-user/features/design/types/design.type";
import {
  applyDesignFill,
  buildDesignFill,
  type FillSource,
  type QuoteAutoFill,
} from "@/apps/web-user/features/design/utils/design-fill.util";
import { getDesign } from "@/apps/web-user/features/design/utils/design.util";
import type {
  QuoteAreaOption,
  QuoteCakeSize,
  QuoteRequestEntry,
} from "@/apps/web-user/features/quote/types/quote.type";
import { isBrokenDraftPhoto } from "@/apps/web-user/features/quote/utils/quote-photo.util";
import { PERSONAL_DRAFTS_CLEARED_EVENT } from "@/apps/web-user/common/utils/personal-drafts.util";

/** 넣은 가게(화면 표시용 정보 포함) */
export interface QuoteDraftStore {
  key: string;
  storeId?: string;
  kakaoPlaceId?: string;
  name: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  placeUrl?: string;
  isPicakeStore: boolean;
}

/** 손님 사진을 AI가 읽은 상태(기획 I-112 ⑥) */
export type PhotoReadState = "reading" | "done" | "failed" | "limit" | "off";

/**
 * 참고 사진: 로그인 전이라 서버에 올리기 전까지 줄인 사진(data URL)으로 둔다.
 * 디자인 모음 사진은 파일 대신 디자인 번호와 사진 주소(/images/designs/…)로 기억한다(저장 공간이 모자라도 남게).
 */
export interface QuoteDraftPhoto {
  id: string;
  /** 보여 줄 사진(줄인 data URL, 디자인 사진 주소, 상품 사진 주소) */
  dataUrl: string;
  /**
   * 이미 올라가 있는 사진 주소(상품 화면에서 연 요청의 상품 사진, 기획 I-01). 보낼 때 다시 올리지 않고 이 주소를 쓴다.
   * 서버는 같은 요청의 상품 사진일 때만 받는다
   */
  remoteUrl?: string;
  designId?: string;
  /** 이 사진에서 가져올 것(없으면 전체) */
  parts?: DesignPart[];
  /** 손님 사진을 AI가 읽은 값 */
  read?: FillSource | null;
  readState?: PhotoReadState;
}

export interface QuoteDraft {
  entry: QuoteRequestEntry | null;
  pickupDate: string | null;
  hourFrom: number | null;
  hourTo: number | null;
  onlyDesignatedStores: boolean;
  area: QuoteAreaOption | null;
  distance: QuoteDistance;
  stores: QuoteDraftStore[];
  photos: QuoteDraftPhoto[];
  description: string;
  requestNote: string;
  /** 크기: 셋 중 고른 것 하나만 값이 있다. 지금 고를 수 있는 값인지는 quoteChoice가 본다 */
  size: QuoteCakeSize | null;
  /** 상품에서 연 요청에서 고른 크기(사장님이 적은 크기의 ID) */
  productSizeId: string | null;
  /** "다른 크기"에 적은 글(고르기만 했으면 빈 글) */
  sizeText: string | null;
  /** 예산(quote-budget.util의 칸). 안 골랐으면 둘 다 null */
  budgetMin: number | null;
  budgetMax: number | null;
  /** 사진 보고 마지막으로 채운 값(✦ 표시) */
  autoFill?: QuoteAutoFill;
  /** 상품 화면 "이 디자인으로 견적 받기"에서 연 요청의 상품(기획 I-01). 이 가게에만일 때만 보낸다 */
  productId?: string | null;
}

export const EMPTY_QUOTE_DRAFT: QuoteDraft = {
  entry: null,
  pickupDate: null,
  hourFrom: null,
  hourTo: null,
  onlyDesignatedStores: false,
  area: null,
  distance: QUOTE_DEFAULT_DISTANCE,
  stores: [],
  photos: [],
  description: "",
  requestNote: "",
  size: null,
  productSizeId: null,
  sizeText: null,
  budgetMin: null,
  budgetMax: null,
};

interface QuoteDraftState {
  draft: QuoteDraft;
  step: number;
  /** 쓰기 시작했는지(이어 쓰기 묻기용) */
  started: boolean;
  /**
   * AI가 채워 준 그대로인지(기획 I-110). 손님이 고치지 않았으면 AI가 새로 만든 주소로 묻지 않고 바꾼다 —
   * AI와 이야기하며 날짜·디자인을 바꿔 가며 여러 번 여는 일이 흔하다
   */
  isLinkFilled: boolean;
  /** byCustomer = false면 화면이 채운 것(받을 동네 미리 채우기)이라 손님이 고친 것으로 치지 않는다 */
  update: (patch: Partial<QuoteDraft>, byCustomer?: boolean) => void;
  setStep: (step: number) => void;
  start: (init?: Partial<QuoteDraft>, at?: { step?: number; isLinkFilled?: boolean }) => void;
  reset: () => void;
  /** 사진을 바꾸고(넣기·빼기·가져올 것·읽은 값) 그에 맞춰 칸을 다시 채운다 */
  setPhotos: (photos: QuoteDraftPhoto[]) => void;
  /** AI가 읽은 결과·읽는 상태만 바꾼다 */
  updatePhotoRead: (id: string, patch: Pick<QuoteDraftPhoto, "read" | "readState">) => void;
}

/** 사진들로 칸을 채운 결과(손님이 고친 칸은 그대로) */
export function withAutoFill(draft: QuoteDraft): QuoteDraft {
  const next = buildDesignFill(
    draft.photos.map((p) => ({
      design: p.designId ? getDesign(p.designId) : (p.read ?? null),
      parts: p.parts ?? ["ALL"],
    })),
  );
  const { patch, auto } = applyDesignFill(draft, draft.autoFill, next);
  return { ...draft, ...patch, autoFill: auto };
}

/** 크기·예산을 고르는 단계 */
const SIZE_BUDGET_STEP = 5;

/**
 * 기기에 남은 옛 요청서를 지금 모양으로.
 * 1: 직접 올린 사진이 0~2픽셀로 줄어 남은 것(12-23 새벽~아침)을 뺀다 — 그대로 두면 고친 뒤에도 "보내지 못했어요"만 나온다.
 * 2: 예산 막대(손대지 않아도 3만~5만원)가 고르는 칸으로 바뀌었다(2027-01-02). 손님이 고른 값인지 알 수 없어 비우고,
 *    확인 화면까지 간 요청서는 크기·예산부터 이어 쓴다.
 */
export function migrateQuoteDraft(persisted: unknown, version: number): unknown {
  const state = persisted as { draft?: QuoteDraft; step?: number } | null | undefined;
  if (version >= 2 || !state?.draft) return persisted;
  const photos = (state.draft.photos ?? []).filter((p) => version >= 1 || !isBrokenDraftPhoto(p));
  return {
    ...state,
    step: Math.min(state.step ?? 1, SIZE_BUDGET_STEP),
    draft: { ...EMPTY_QUOTE_DRAFT, ...state.draft, photos, budgetMin: null, budgetMax: null },
  };
}

/**
 * 쓰던 요청서. 로그인(카카오·구글·애플)이 다른 사이트를 다녀오므로 기기에 남긴다.
 * 사진이 커서 저장 공간이 모자라면 사진 없이 남긴다.
 */
export const useQuoteDraftStore = create<QuoteDraftState>()(
  persist(
    (set) => ({
      draft: EMPTY_QUOTE_DRAFT,
      step: 1,
      started: false,
      isLinkFilled: false,
      update: (patch, byCustomer = true) =>
        set((s) => ({
          draft: { ...s.draft, ...patch },
          started: true,
          isLinkFilled: s.isLinkFilled && !byCustomer,
        })),
      setStep: (step) => set({ step }),
      start: (init, { step = 1, isLinkFilled = false } = {}) =>
        set({
          draft: withAutoFill({ ...EMPTY_QUOTE_DRAFT, ...init }),
          step,
          started: true,
          isLinkFilled,
        }),
      reset: () =>
        set({
          draft: EMPTY_QUOTE_DRAFT,
          step: 1,
          started: false,
          isLinkFilled: false,
        }),
      setPhotos: (photos) =>
        set((s) => ({
          draft: withAutoFill({ ...s.draft, photos }),
          started: true,
          isLinkFilled: false,
        })),
      updatePhotoRead: (id, patch) =>
        set((s) => ({
          draft: withAutoFill({
            ...s.draft,
            photos: s.draft.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)),
          }),
        })),
    }),
    {
      name: QUOTE_DRAFT_STORAGE_KEY,
      version: 2,
      migrate: (persisted, version) => migrateQuoteDraft(persisted, version) as QuoteDraftState,
      storage: createJSONStorage(() => ({
        getItem: (name) => window.localStorage.getItem(name),
        setItem: (name, value) => {
          try {
            window.localStorage.setItem(name, value);
          } catch {
            // 저장 공간이 모자라면 사진을 빼고 남긴다
            try {
              const parsed = JSON.parse(value);
              // 디자인 모음·상품 사진은 주소만이라 남긴다
              parsed.state.draft.photos = (parsed.state.draft.photos ?? []).filter(
                (p: QuoteDraftPhoto) => p.designId || p.remoteUrl,
              );
              window.localStorage.setItem(name, JSON.stringify(parsed));
            } catch {
              /* 저장 못 해도 화면은 계속 쓴다 */
            }
          }
        },
        removeItem: (name) => window.localStorage.removeItem(name),
      })),
    },
  ),
);

// 손님이 로그아웃·탈퇴하면 이미 열려 있는 요청서도 비운다(기기에 남은 것은 personal-drafts.util이 지움)
if (typeof window !== "undefined") {
  window.addEventListener?.(PERSONAL_DRAFTS_CLEARED_EVENT, () =>
    useQuoteDraftStore.getState().reset(),
  );
}
