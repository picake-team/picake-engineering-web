"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { coarseCoord } from "@/apps/web-user/common/utils/coarse-coords.util";
import { Icon } from "@/apps/web-user/common/components/icons";
import { Calendar } from "@/apps/web-user/common/components/calendars/Calendar";
import { TextArea } from "@/apps/web-user/common/components/textareas/TextArea";
import { Toggle } from "@/apps/web-user/common/components/inputs/Toggle";
import { ImageModal } from "@/apps/web-user/common/components/sliders/ImageModal";
import { QuoteWriteHelpSheet } from "@/apps/web-user/features/quote/components/form/QuoteWriteHelpSheet";
import { Skeleton } from "@/apps/web-user/common/components/skeleton";
import { cn } from "@/apps/web-user/common/lib/utils";
import {
  QUOTE_LIMITS,
  QUOTE_NO_REPLAY,
  QUOTE_SIZE_OPTIONS,
} from "@/apps/web-user/features/quote/constants/quote.constant";
import {
  useQuoteDraftStore,
  type PhotoReadState,
  type QuoteDraft,
  type QuoteDraftPhoto,
} from "@/apps/web-user/features/quote/store/quote-draft.store";
import {
  DesignPickSheet,
  QuotePhotoTile,
} from "@/apps/web-user/features/quote/components/form/QuotePhotoParts";
import { designApi } from "@/apps/web-user/features/design/apis/design.api";
import {
  designPhotos,
  isPhotoReadOff,
  setPhotoReadOff,
} from "@/apps/web-user/features/design/utils/design.util";
import {
  isAllParts,
  isAutoFilled,
  partsChipLabel,
} from "@/apps/web-user/features/design/utils/design-fill.util";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import {
  DistanceSlider,
  Field,
  HourRangeSheet,
  NoticeBox,
  FillNote,
  Pill,
  StepTitle,
} from "@/apps/web-user/features/quote/components/form/QuoteFormParts";
import {
  AreaSearchSheet,
  StoreBadge,
  StoreSearchSheet,
} from "@/apps/web-user/features/quote/components/form/QuoteSearchSheets";
import { quoteLocalApi } from "@/apps/web-user/features/quote/apis/quote.api";
import {
  firstSelectableHour,
  formatDeadline,
  formatHour,
  formatHourRange,
  formatPickupDate,
  fromYmd,
  pickupWindow,
  kstHour,
  todayKstYmd,
  toYmd,
} from "@/apps/web-user/features/quote/utils/quote-time.util";
import { budgetText } from "@/apps/web-user/features/quote/utils/quote-budget.util";
import {
  productSizePrice,
  quoteSizeText,
  type QuoteChoice,
} from "@/apps/web-user/features/quote/utils/quote-choice.util";
import { distanceKm, formatKm } from "@/apps/web-user/features/quote/utils/quote-geo.util";
import type { Product } from "@/apps/web-user/features/product/types/product.type";
import { sizeNote, sizeShortLabel } from "@/apps/web-user/features/product/utils/cake-size.util";
import { formatProductPrice } from "@/apps/web-user/features/product/utils/product-price.util";
import { smallPhotoUrl } from "@/apps/web-user/common/utils/photo-url.util";
import { shrinkPhoto } from "@/apps/web-user/features/quote/utils/quote-photo.util";
import { useUserLocation } from "@/apps/web-user/common/hooks/useUserLocation";
import { requestCurrentPosition } from "@/apps/web-user/common/utils/current-position.util";
import { reverseGeocode } from "@/apps/web-user/common/utils/kakao-geocode.util";
import { recordLocationUsage } from "@/apps/web-user/common/utils/location-usage.util";
import { isWebViewEnvironment } from "@/apps/web-user/common/utils/webview.bridge";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";

/** "견적은 23일(수) 밤 11시까지 받아요" */
export function DeadlineNotice({ draft, now }: { draft: QuoteDraft; now: Date }) {
  if (!draft.pickupDate) return null;
  const w = pickupWindow(draft.pickupDate, draft.hourFrom, now);
  if (!w) return null;
  return <NoticeBox>견적은 {formatDeadline(w.deadline, now)}까지 받아요</NoticeBox>;
}

/* ───────────── 1단계: 언제 ───────────── */
export function StepWhen({ now }: { now: Date }) {
  const { draft, update } = useQuoteDraftStore();
  const [sheetOpen, setSheetOpen] = useState(false);
  const todayYmd = todayKstYmd(now);
  const minDate = useMemo(() => {
    const d = fromYmd(todayYmd);
    if (firstSelectableHour(todayYmd, now) === null) d.setDate(d.getDate() + 1);
    return d;
  }, [todayYmd, now]);
  const maxDate = useMemo(() => {
    const d = fromYmd(todayYmd);
    d.setDate(d.getDate() + 364);
    return d;
  }, [todayYmd]);
  const firstHour = draft.pickupDate ? (firstSelectableHour(draft.pickupDate, now) ?? 0) : 0;
  const [tempFrom, setTempFrom] = useState(14);
  const [tempTo, setTempTo] = useState(17);

  const openSheet = () => {
    const from = Math.max(draft.hourFrom ?? 14, firstHour);
    setTempFrom(from);
    setTempTo(Math.min(24, Math.max(draft.hourTo ?? from + 3, from + 1)));
    setSheetOpen(true);
  };

  // 날짜를 바꿔 고른 시간이 3시간 안이 되면 시간을 지운다
  useEffect(() => {
    if (
      draft.pickupDate &&
      draft.hourFrom !== null &&
      !pickupWindow(draft.pickupDate, draft.hourFrom, now)
    ) {
      update({ hourFrom: null, hourTo: null });
    }
  }, [draft.pickupDate, draft.hourFrom, now, update]);

  return (
    <div>
      <StepTitle title="언제 받으세요?" description="케이크를 찾으러 갈 날이에요" />
      <Field label="픽업 날짜">
        <Calendar
          selectedDate={draft.pickupDate ? fromYmd(draft.pickupDate) : null}
          minDate={minDate}
          maxDate={maxDate}
          // 손님이 직접 고르게 한다(예약 달력처럼 오늘을 자동으로 고르지 않음)
          autoSelectToday={false}
          className="border-0 p-0 shadow-none"
          onDateSelect={(date) => update({ pickupDate: toYmd(date) })}
        />
      </Field>
      <Field label="시간" optional="선택">
        <button
          type="button"
          disabled={!draft.pickupDate}
          onClick={openSheet}
          className="flex h-[42px] w-full items-center justify-between rounded-[8px] border border-gray-100 px-[12px] text-sm disabled:opacity-50"
        >
          <span className="flex items-center gap-[6px] text-gray-900">
            {draft.hourFrom !== null && draft.hourTo !== null
              ? formatHourRange(draft.hourFrom, draft.hourTo)
              : "아무 때나 괜찮아요"}
          </span>
          <span className="text-xs text-gray-500">바꾸기 ›</span>
        </button>
      </Field>
      <DeadlineNotice draft={draft} now={now} />
      <HourRangeSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        firstHour={firstHour}
        from={tempFrom}
        to={tempTo}
        onChange={(from, to) => {
          setTempFrom(from);
          setTempTo(to);
        }}
        onConfirm={() => {
          update({ hourFrom: tempFrom, hourTo: tempTo });
          setSheetOpen(false);
        }}
        onClear={() => {
          update({ hourFrom: null, hourTo: null });
          setSheetOpen(false);
        }}
      />
    </div>
  );
}

/** "현재 위치"를 기다리는 가장 긴 시간 */
const LOCATE_LIMIT_MS = 20_000;

/* ───────────── 2단계: 어디서 ───────────── */
export function StepWhere() {
  const { draft, update } = useQuoteDraftStore();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!draft.area || draft.distance === "SIDO") {
      setCount(null);
      return;
    }
    // 거리 막대를 끄는 동안 칸마다 검색하지 않게 잠깐(0.3초) 멈췄을 때만 센다
    let cancelled = false;
    const { latitude, longitude } = draft.area;
    const km = draft.distance;
    const t = setTimeout(() => {
      quoteLocalApi
        .countPlaces(latitude, longitude, km)
        .then((n) => !cancelled && setCount(n))
        .catch(() => !cancelled && setCount(null));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [draft.area, draft.distance]);

  // 현재 위치: 앱이면 앱을 거쳐, 웹이면 브라우저에서 받는다(동네 창 "현재 위치로 설정"과 같은 방법).
  // 이미 받아 둔 위치가 있으면 바로 쓴다. 기기 좌표는 동네로 바꾸는 데만 쓰고 요청서에 저장하지 않는다
  const { location } = useUserLocation();
  const [locateFailed, setLocateFailed] = useState(false);
  // 지금 기다리는 "현재 위치"의 번호. 그 사이 손으로 동네를 고르거나 다음 단계로 가면, 늦게 온 위치가 덮지 않게 버린다
  // (12-23 — 연남동을 고른 뒤 위치가 와서 다른 동네로 바뀌었다)
  const locateSeq = useRef(0);

  const stopLocating = () => {
    locateSeq.current += 1;
    setLocating(false);
    setLocateFailed(false);
  };

  useEffect(
    () => () => {
      locateSeq.current += 1;
    },
    [],
  );

  // 연결이 끊기거나 앱이 답하지 않아도 버튼이 "찾는 중"에 남지 않게 끝을 둔다(권한 창을 기다리는 15초보다 길게)
  useEffect(() => {
    if (!locating) return;
    const giveUp = setTimeout(() => {
      locateSeq.current += 1;
      setLocating(false);
      setLocateFailed(true);
    }, LOCATE_LIMIT_MS);
    return () => clearTimeout(giveUp);
  }, [locating]);

  const locate = async () => {
    const seq = ++locateSeq.current;
    setLocateFailed(false);
    setLocating(true);
    const position = location ?? (await requestCurrentPosition());
    // 홈·검색의 동네도 이 위치로 맞춘다(앱은 위치를 받을 때 함께 한다)
    if (position && !location && !isWebViewEnvironment()) {
      void reverseGeocode(position.latitude, position.longitude).then((address) => {
        if (address) useUserCurrentLocationStore.getState().setAddress(address);
      });
    }
    if (position) recordLocationUsage("AREA_NAME");
    const area =
      position &&
      (await quoteLocalApi
        .areaFromCoords(coarseCoord(position.latitude), coarseCoord(position.longitude))
        .catch(() => null));
    if (seq !== locateSeq.current) return;
    setLocating(false);
    if (area) update({ area });
    else setLocateFailed(true);
  };

  const sido = draft.area?.sido ?? "시·도";
  const rangeText = draft.distance === "SIDO" ? `${sido} 전체` : `${draft.distance}km 안`;

  return (
    <div>
      <StepTitle title="어디서 받으세요?" description="이 동네 근처 가게에 물어봐 드려요" />
      <Field label="받을 동네">
        <div className="flex gap-[8px]">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex h-[42px] min-w-0 flex-1 items-center gap-[6px] rounded-[8px] border border-gray-100 px-[12px] text-left text-sm"
          >
            <Icon name="search" width={16} height={16} className="shrink-0 text-gray-400" />
            <span className={cn("truncate", draft.area ? "text-gray-900" : "text-gray-400")}>
              {draft.area?.fullName ?? "동 이름으로 찾기"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void locate()}
            disabled={locating}
            className="flex h-[42px] shrink-0 items-center gap-[4px] rounded-[8px] border border-gray-100 px-[12px] text-sm text-gray-700"
          >
            <Icon name="currentLocation" width={16} height={16} />
            {locating ? "찾는 중" : "현재 위치"}
          </button>
        </div>
        {locateFailed && (
          <p className="mt-[6px] text-xs text-gray-500">
            현재 위치를 찾지 못했어요. 동 이름으로 찾아 주세요.
          </p>
        )}
      </Field>
      {draft.area && (
        <Field
          label="어디까지 괜찮으세요?"
          right={
            <span className="text-xs text-gray-500">
              {count !== null && `케이크 가게 약 ${count}곳`}
            </span>
          }
          caption={
            count !== null && count < 3
              ? "이 범위에는 가게가 적어요. 거리를 넓혀 보세요"
              : `${draft.area.name}에서 ${rangeText}의 가게 중 몇 곳에 Picake가 물어봐 드려요`
          }
        >
          <p className="mb-[4px] text-base font-bold text-gray-900">{rangeText}</p>
          <DistanceSlider
            value={draft.distance}
            sidoLabel={sido}
            onChange={(distance) => update({ distance })}
          />
        </Field>
      )}
      <AreaSearchSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onSelect={(area) => {
          stopLocating();
          update({ area });
          setSheetOpen(false);
        }}
      />
    </div>
  );
}

/* ───────────── 3단계: 물어볼 가게 ───────────── */
export function StepStores() {
  const { draft, update } = useQuoteDraftStore();
  const [sheetOpen, setSheetOpen] = useState(false);
  const near = draft.area
    ? { latitude: draft.area.latitude, longitude: draft.area.longitude }
    : null;
  const rangeKm = draft.distance === "SIDO" ? null : draft.distance;

  return (
    <div>
      <StepTitle
        title="꼭 물어보고 싶은 가게가 있나요?"
        description={`없으면 넘어가도 돼요. ${QUOTE_LIMITS.MAX_STORES}곳까지 넣을 수 있어요`}
      />
      <Field label="가게 찾기">
        <button
          type="button"
          disabled={draft.stores.length >= QUOTE_LIMITS.MAX_STORES}
          onClick={() => setSheetOpen(true)}
          className="flex h-[42px] w-full items-center gap-[6px] rounded-[8px] border border-gray-100 px-[12px] text-left text-sm text-gray-400 disabled:opacity-50"
        >
          <Icon name="search" width={16} height={16} className="shrink-0 text-gray-400" />
          가게 이름으로 찾기
        </button>
      </Field>
      {draft.stores.length > 0 && (
        <Field
          label="넣은 가게"
          right={
            <span className="text-xs text-gray-500">
              {draft.stores.length}/{QUOTE_LIMITS.MAX_STORES}
            </span>
          }
        >
          <ul className="flex flex-col gap-[8px]">
            {draft.stores.map((s) => {
              const km =
                near && s.latitude && s.longitude
                  ? distanceKm(near, { latitude: s.latitude, longitude: s.longitude })
                  : null;
              const outside = km !== null && rangeKm !== null && km > rangeKm;
              return (
                <li
                  key={s.key}
                  className="flex items-center justify-between rounded-xl border border-gray-100 px-[16px] py-[12px]"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-[6px]">
                      <span className="truncate text-sm font-bold text-gray-900">{s.name}</span>
                      <StoreBadge isPicake={s.isPicakeStore} />
                    </span>
                    <span className="block truncate text-xs text-gray-500">
                      {[km !== null ? formatKm(km) : null, s.address].filter(Boolean).join(" · ")}
                    </span>
                    {outside && (
                      <span className="block text-xs text-gray-500">
                        고른 범위({rangeKm}km) 밖이어도 물어봐요
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label={`${s.name} 빼기`}
                    className="ml-[8px] shrink-0"
                    onClick={() => update({ stores: draft.stores.filter((x) => x.key !== s.key) })}
                  >
                    <Icon name="close" width={16} height={16} className="text-gray-400" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Field>
      )}
      {draft.stores.length > 0 && !draft.onlyDesignatedStores && (
        <NoticeBox>
          넣은 가게와 근처 가게
          {rangeKm !== null ? `(${rangeKm}km 안)` : `(${draft.area?.sido ?? ""} 전체)`}에 함께
          물어봐요
        </NoticeBox>
      )}
      <StoreSearchSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        near={near}
        selectedKeys={draft.stores.map((s) => s.key)}
        onSelect={(store) => {
          if (
            draft.stores.length < QUOTE_LIMITS.MAX_STORES &&
            !draft.stores.some((s) => s.key === store.key)
          ) {
            update({ stores: [...draft.stores, store] });
          }
          setSheetOpen(false);
        }}
      />
    </div>
  );
}

/* ───────────── 4단계: 어떤 케이크 ───────────── */
const PHOTO_READ_MESSAGE: Partial<Record<PhotoReadState, string>> = {
  failed: "사진을 읽지 못했어요. 직접 적어 주세요",
  limit: "오늘은 사진 읽기를 다 썼어요. 직접 적어 주세요",
};

/** 손님 사진을 AI가 읽어 칸을 채운다(기획 I-112 ⑥). 읽는 동안 사진을 빼면 결과를 버린다 */
/** 지금 서버에서 읽고 있는 사진(새로 고침 뒤 "읽는 중"이 남아 있으면 다시 읽는다) */
const inFlightReads = new Set<string>();

function readOwnPhoto(id: string, dataUrl: string) {
  if (inFlightReads.has(id)) return;
  inFlightReads.add(id);
  const store = useQuoteDraftStore.getState;
  const finish = (patch: Pick<QuoteDraftPhoto, "read" | "readState">) => {
    inFlightReads.delete(id);
    const photo = store().draft.photos.find((p) => p.id === id);
    // 그사이 사진을 뺐거나 사진 읽기를 껐으면 결과를 버린다
    if (!photo || photo.readState !== "reading") return;
    store().updatePhotoRead(id, patch);
  };
  designApi
    .readPhoto(dataUrl)
    .then((res) => {
      if ("unreadable" in res) {
        finish({ read: null, readState: "failed" });
        trackEvent("fail_quote_photo_read", { reason: "unreadable" });
        return;
      }
      finish({
        read: { parts: res.parts },
        readState: "done",
      });
      trackEvent("success_quote_photo_read");
    })
    .catch((e) => {
      const r = (
        e as {
          response?: {
            status?: number;
            data?: { message?: unknown; data?: { message?: unknown } };
          };
        }
      )?.response;
      // 하루 횟수(429 "오늘은…")만 "다 썼어요", 분당 제한·오류는 못 읽음
      // 서버 오류 글은 본문의 data.message에 온다(맨 위 message만 봐서 "다 썼어요"가 한 번도 안 나왔음, 11-18 검토)
      const limit =
        r?.status === 429 &&
        JSON.stringify(r?.data?.data?.message ?? r?.data?.message ?? "").includes("오늘은");
      finish({ read: null, readState: limit ? "limit" : "failed" });
      trackEvent("fail_quote_photo_read", { reason: limit ? "limit" : "error" });
    });
}

export function StepCake() {
  const { draft, update, setPhotos, updatePhotoRead } = useQuoteDraftStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [adding, setAdding] = useState(false);
  const [readOff, setReadOff] = useState(false);
  // 사진을 줄이는 동안 스위치를 끄면 그 사진부터 읽지 않게, 기다린 뒤에는 지금 값을 본다
  const readOffRef = useRef(readOff);
  readOffRef.current = readOff;
  const [pickOpen, setPickOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  // 크게 보는 사진 번호(상품 상세와 같은 ImageModal: 넘기기·두 손가락 확대)
  const [viewing, setViewing] = useState<number | null>(null);
  const { showAlert } = useAlertStore();
  const hasPhoto = draft.photos.length > 0;
  const multi = draft.photos.length >= 2;
  // 직접 올린 사진만(디자인 모음·상품 사진은 읽지 않는다)
  const ownPhotos = draft.photos.filter((p) => !p.designId && !p.remoteUrl);
  const room = QUOTE_LIMITS.MAX_PHOTOS - draft.photos.length;
  const reading = ownPhotos.some((p) => p.readState === "reading");
  const readProblem = ownPhotos.map((p) => p.readState).find((st) => st && PHOTO_READ_MESSAGE[st]);
  const descFilled = isAutoFilled("description", draft, draft.autoFill);
  const filledFrom = draft.photos.filter((p) => p.designId || p.read).length;

  useEffect(() => {
    const off = isPhotoReadOff();
    setReadOff(off);
    // 읽는 중에 화면을 닫았다 열었으면 다시 읽는다(끈 상태면 끔으로)
    for (const p of useQuoteDraftStore.getState().draft.photos) {
      if (p.designId || p.readState !== "reading" || inFlightReads.has(p.id)) continue;
      if (off) updatePhotoRead(p.id, { read: p.read, readState: "off" });
      else readOwnPhoto(p.id, p.dataUrl);
    }
  }, [updatePhotoRead]);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!picked.length || room <= 0) return;
    setAdding(true);
    try {
      const results = await Promise.allSettled(
        picked.slice(0, room).map((file) => shrinkPhoto(file)),
      );
      // 줄이는 동안 디자인 사진을 넣었을 수 있어 남은 칸을 다시 센다
      const left = QUOTE_LIMITS.MAX_PHOTOS - useQuoteDraftStore.getState().draft.photos.length;
      const shrunk = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      if (shrunk.length < results.length) {
        showAlert({
          type: "warning",
          title: "사진을 올리지 못했어요",
          message: "열 수 없는 사진이 있어요. 다른 사진(JPG·PNG)으로 올려 주세요.",
        });
      }
      const off = readOffRef.current; // 저장소가 막힌 브라우저에서도 이번 화면에서 끈 것을 따른다
      const added: QuoteDraftPhoto[] = shrunk.slice(0, Math.max(0, left)).map((dataUrl) => ({
        id: `${Date.now()}-${Math.random()}`,
        dataUrl,
        parts: ["ALL"],
        readState: off ? "off" : "reading",
      }));
      setPhotos([...useQuoteDraftStore.getState().draft.photos, ...added]);
      if (!off) added.forEach((p) => readOwnPhoto(p.id, p.dataUrl));
    } finally {
      setAdding(false);
    }
  };

  const toggleReadOff = () => {
    const off = !readOff;
    setReadOff(off);
    setPhotoReadOff(off);
    trackEvent("engage_quote_photo_read_toggle", { off });
    const photos = useQuoteDraftStore.getState().draft.photos.filter((p) => !p.designId);
    if (off) {
      // 끄면 읽고 있던 사진의 결과도 쓰지 않는다
      photos
        .filter((p) => p.readState === "reading")
        .forEach((p) => updatePhotoRead(p.id, { read: p.read, readState: "off" }));
    } else {
      // 다시 켜면 아직 읽지 않은 사진을 읽는다
      photos
        .filter((p) => p.readState === "off")
        .forEach((p) => {
          updatePhotoRead(p.id, { read: p.read, readState: "reading" });
          readOwnPhoto(p.id, p.dataUrl);
        });
    }
  };

  return (
    // 설명 칸이 "다음" 버튼 위까지 남는 높이를 채운다(운영자 11-14)
    <div className="flex flex-1 flex-col">
      <StepTitle title="어떤 케이크인가요?" description="사진이나 설명 중 하나만 있으면 돼요" />
      <Field
        label="참고 사진"
        optional={`${QUOTE_LIMITS.MAX_PHOTOS}장까지`}
        right={
          room > 0 ? (
            <button
              type="button"
              disabled={adding}
              onClick={() => setPickOpen(true)}
              className="-my-[11px] shrink-0 py-[11px] pl-[12px] text-2sm text-gray-500 disabled:opacity-50"
            >
              디자인 모음에서 고르기 ›
            </button>
          ) : undefined
        }
      >
        <div className="flex w-full gap-[6px] overflow-auto">
          {room > 0 && (
            <button
              type="button"
              disabled={adding}
              onClick={() => inputRef.current?.click()}
              className={cn(
                "flex h-[100px] flex-col items-center justify-center rounded-lg border border-dashed border-gray-200",
                hasPhoto ? "w-[100px] shrink-0" : "w-full",
              )}
            >
              <Icon name="addPhoto" width={24} height={24} className="mb-[4px] text-gray-300" />
              <span className="text-center text-sm text-gray-300">
                {adding ? "올리는 중…" : hasPhoto ? "사진 추가" : "참고할 사진을 올려 주세요"} (
                {draft.photos.length}/{QUOTE_LIMITS.MAX_PHOTOS})
              </span>
            </button>
          )}
          {draft.photos.map((p, i) => (
            <QuotePhotoTile
              key={p.id}
              photo={p}
              index={i}
              multi={multi}
              onOpen={() => setViewing(i)}
              onRemove={() => setPhotos(draft.photos.filter((x) => x.id !== p.id))}
            />
          ))}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={onPick}
          />
        </div>
        {/* 사진 읽기 켜고 끄기(운영자 11-14 고름): 못 읽었으면 아래 줄에 알린다 */}
        {ownPhotos.length > 0 && (
          <div className="mt-[8px] flex items-center gap-[12px] rounded-lg border border-gray-100 px-[12px] py-[10px]">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-900">
                <span className="text-primary">✦</span> 사진 보고 설명 채우기
              </p>
              <p
                className={cn(
                  "mt-[2px] text-2sm",
                  !readOff && readProblem ? "text-gray-700" : "text-gray-500",
                )}
              >
                {readOff
                  ? "꺼져 있어요. 켜면 직접 올린 사진을 읽어요"
                  : readProblem
                    ? PHOTO_READ_MESSAGE[readProblem]
                    : "직접 올린 사진은 AI가 읽어요"}
              </p>
            </div>
            <Toggle checked={!readOff} onChange={toggleReadOff} ariaLabel="사진 보고 설명 채우기" />
          </div>
        )}
        {/* 스위치 아래에 안내(운영자 11-14 순서 바꿈) */}
        {hasPhoto && (
          <div className="mt-[8px]">
            <NoticeBox>손으로 만드는 케이크라 사진과 조금 다를 수 있어요</NoticeBox>
          </div>
        )}
      </Field>
      <Field
        label="설명"
        // 마지막 칸이라 아래 여백 없이 "다음" 버튼 위까지 채운다
        className="mb-0 flex flex-1 flex-col"
        caption={hasPhoto ? undefined : "원하는 케이크와 케이크에 쓸 글자를 적어 주세요"}
        right={
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="-my-[11px] shrink-0 py-[11px] pl-[12px] text-2sm text-gray-500"
          >
            무엇을 쓸까요? ›
          </button>
        }
      >
        <div className="relative flex flex-1 flex-col">
          <TextArea
            value={draft.description}
            onChange={(description) => update({ description })}
            containerClassName="flex flex-1 flex-col"
            // 남는 높이를 채우고, 화면이 작으면 200에서 멈춘다(그때는 페이지가 내려간다)
            className="h-auto min-h-[200px] flex-1 leading-[22px]"
            maxLength={QUOTE_LIMITS.DESCRIPTION_MAX}
            showCount
            placeholder={
              reading && !draft.description
                ? ""
                : hasPhoto
                  ? '예: 글씨는 "지수야 생일 축하해"로, 강아지 대신 곰돌이'
                  : '예: 하늘색 바탕에 곰돌이, 글씨는 "지수야 생일 축하해"'
            }
          />
          {reading && !draft.description && (
            <span className="pointer-events-none absolute left-[13px] top-[11px] text-sm text-primary">
              ✦ 사진 읽는 중…
            </span>
          )}
        </div>
        {reading && (
          <p className="mt-[6px] text-2sm text-gray-500">읽는 동안 다른 칸을 써도 돼요</p>
        )}
        {descFilled && (
          <FillNote sub="케이크에 쓸 글자가 다르면 꼭 고쳐 주세요">
            {filledFrom > 1 ? `사진 ${filledFrom}장을 보고 채웠어요` : "사진 보고 채웠어요"}
          </FillNote>
        )}
      </Field>
      <QuoteWriteHelpSheet isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
      {viewing !== null &&
        createPortal(
          // 손님 사진이 세션 녹화에 남지 않게
          <div className={QUOTE_NO_REPLAY}>
            <ImageModal
              isOpen
              onClose={() => setViewing(null)}
              images={draft.photos.map((p) => ({ id: p.id, url: p.dataUrl }))}
              initialIndex={Math.min(viewing, draft.photos.length - 1)}
            />
          </div>,
          document.body,
        )}
      <DesignPickSheet
        isOpen={pickOpen}
        room={room}
        exclude={draft.photos.flatMap((p) => (p.designId ? [p.designId] : []))}
        onClose={() => setPickOpen(false)}
        onPick={(picks) => {
          trackEvent("engage_quote_design_pick", { count: picks.length });
          setPhotos([
            ...useQuoteDraftStore.getState().draft.photos,
            ...picks.flatMap((x) => designPhotos([x.designId], x.parts)),
          ]);
        }}
      />
    </div>
  );
}

/* ───────────── 5단계: 크기·예산·요청 사항 ───────────── */

/** 어느 상품의 견적인지(상품 화면에서 연 요청서) */
function ProductCard({ product }: { product: Product }) {
  const photo = product.images[0];
  return (
    <div className="mb-[24px] flex items-center gap-[12px] rounded-xl border border-gray-100 p-[10px]">
      {photo && (
        <img
          src={smallPhotoUrl(photo)}
          alt=""
          className="h-[56px] w-[56px] shrink-0 rounded-lg bg-gray-50 object-cover"
        />
      )}
      <div className="min-w-0">
        <p className="line-clamp-2 break-keep text-2sm text-gray-900">{product.name}</p>
        <p className="mt-[2px] text-sm font-bold text-gray-900">{formatProductPrice(product)}</p>
      </div>
    </div>
  );
}

/** 크기 칸: 이름 아래 작은 글(몇 명·값) */
function SizePill({
  label,
  sub,
  selected,
  onClick,
}: {
  label: string;
  sub: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <Pill
      selected={selected}
      onClick={onClick}
      className="h-auto min-h-[44px] min-w-0 flex-col gap-0 rounded-[12px] px-[4px] py-[5px] leading-tight"
    >
      <span className="line-clamp-2 break-keep">{label}</span>
      <span className={cn("text-2xs font-normal", selected ? "text-gray-600" : "text-gray-500")}>
        {sub}
      </span>
    </Pill>
  );
}

/** 상품에 사장님이 적은 크기와 "다른 크기". 적은 크기가 그 가게가 만드는 전부는 아니라 늘 직접 적을 수 있게 한다 */
function ProductSizeField({ product, choice }: { product: Product; choice: QuoteChoice }) {
  const { draft, update } = useQuoteDraftStore();
  const { productSizes, size } = choice;
  const other = size?.kind === "other";
  // 다른 크기를 눌렀을 때만 바로 적게 한다(돌아와서 다시 볼 때 키보드가 저절로 뜨지 않게). 적다가 다른 칸을 눌러도 글은 남긴다
  const [typing, setTyping] = useState(false);
  const typedRef = useRef(draft.sizeText ?? "");
  return (
    <Field
      label="크기"
      caption={size?.kind === "product" ? sizeNote(size.option) || undefined : undefined}
    >
      <div
        className="grid gap-[8px]"
        style={{
          gridTemplateColumns: `repeat(${Math.min(productSizes.length + 1, 3)}, minmax(0, 1fr))`,
        }}
      >
        {productSizes.map((s) => (
          <SizePill
            key={s.id}
            label={sizeShortLabel(s)}
            sub={productSizePrice(product, s)}
            selected={size?.kind === "product" && size.option.id === s.id}
            onClick={() => update({ size: null, productSizeId: s.id, sizeText: null })}
          />
        ))}
        <SizePill
          label="다른 크기"
          sub="직접 적기"
          selected={other}
          onClick={() => {
            setTyping(true);
            update({ size: null, productSizeId: null, sizeText: typedRef.current });
          }}
        />
      </div>
      {other && (
        <input
          type="text"
          value={size.text}
          onChange={(e) => {
            typedRef.current = e.target.value;
            update({ sizeText: e.target.value });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur();
          }}
          autoFocus={typing}
          enterKeyHint="done"
          maxLength={QUOTE_LIMITS.SIZE_TEXT_MAX}
          placeholder="3호, 15명쯤 먹어요"
          aria-label="원하는 크기"
          className="mt-[8px] h-[44px] w-full rounded-lg border border-gray-100 px-[12px] text-sm text-gray-900 outline-none transition-colors duration-base focus:border-gray-900"
        />
      )}
    </Field>
  );
}

/** 정해 둔 여섯 칸 */
function PresetSizeField({ choice }: { choice: QuoteChoice }) {
  const { update } = useQuoteDraftStore();
  const picked = choice.size?.kind === "preset" ? choice.size.option : null;
  return (
    <Field
      label="크기"
      caption={picked ? `${picked.diameter} · 가게마다 조금씩 달라요` : undefined}
    >
      <div className="grid grid-cols-3 gap-[8px]">
        {QUOTE_SIZE_OPTIONS.map((s) => (
          <SizePill
            key={s.value}
            label={s.label}
            sub={s.people}
            selected={picked?.value === s.value}
            onClick={() => update({ size: s.value, productSizeId: null, sizeText: null })}
          />
        ))}
      </div>
    </Field>
  );
}

function BudgetField({ choice }: { choice: QuoteChoice }) {
  const { update } = useQuoteDraftStore();
  const { budgets, budget, budgetOptional } = choice;
  // 백만 원대는 글이 길어("100만~150만원") 두 칸씩, 아주 좁은 휴대폰(320)도 두 칸씩
  const long = budgets.some((b) => budgetText(b).length > 8);
  return (
    <Field label="예산" optional={budgetOptional ? "선택" : undefined}>
      <div className={cn("grid grid-cols-2 gap-[8px]", !long && "min-[360px]:grid-cols-3")}>
        {budgets.map((b) => {
          const selected = b === budget;
          return (
            <Pill
              key={budgetText(b)}
              selected={selected}
              // 안 골라도 되는 요청서에서는 다시 누르면 풀린다
              onClick={() =>
                update(
                  selected && budgetOptional
                    ? { budgetMin: null, budgetMax: null }
                    : { budgetMin: b.min, budgetMax: b.max },
                )
              }
              className="h-[44px] whitespace-nowrap rounded-[12px] px-[4px]"
            >
              {budgetText(b)}
            </Pill>
          );
        })}
      </div>
    </Field>
  );
}

/** 상품을 불러오는 동안(로그인하고 돌아왔을 때 등) 카드·칸 자리를 비워 둔다 */
function ProductLoading() {
  return (
    <div aria-busy="true">
      <Skeleton className="mb-[24px] h-[78px] rounded-xl" />
      <Skeleton className="mb-[10px] h-[20px] w-[40px] rounded" />
      <Skeleton className="mb-[24px] h-[44px] rounded-[12px]" />
      <Skeleton className="mb-[10px] h-[20px] w-[40px] rounded" />
      <Skeleton className="mb-[24px] h-[96px] rounded-[12px]" />
    </div>
  );
}

export function StepSizeBudget({
  product,
  loading,
  choice,
}: {
  /** 상품 화면에서 연 요청서의 상품 */
  product: Product | null;
  loading: boolean;
  choice: QuoteChoice;
}) {
  const { draft, update } = useQuoteDraftStore();
  return (
    <div>
      <StepTitle
        title="크기와 예산을 알려 주세요"
        description="대략 골라도 괜찮아요"
        className={product || loading ? "mb-[20px]" : undefined}
      />
      {loading ? (
        <ProductLoading />
      ) : (
        <>
          {product && <ProductCard product={product} />}
          {product && choice.productSizes.length > 0 ? (
            <ProductSizeField product={product} choice={choice} />
          ) : (
            <PresetSizeField choice={choice} />
          )}
          <BudgetField choice={choice} />
        </>
      )}
      {/* 요청 사항은 크기·예산과 같은 "조건" 단계에(운영자 11-14 "다") */}
      <Field label="요청 사항" optional="선택">
        <TextArea
          value={draft.requestNote}
          onChange={(requestNote) => update({ requestNote })}
          maxLength={QUOTE_LIMITS.REQUEST_NOTE_MAX}
          showCount
          placeholder="알레르기, 초·토퍼, 맛(예: 초코 시트) 등"
        />
      </Field>
    </div>
  );
}

/* ───────────── 6단계: 확인하고 보내기 ───────────── */
export function StepConfirm({
  now,
  product,
  loading,
  choice,
  onEdit,
}: {
  now: Date;
  product: Product | null;
  loading: boolean;
  choice: QuoteChoice;
  onEdit: (step: number) => void;
}) {
  const { draft } = useQuoteDraftStore();
  const { size, sizeDone, budget, budgetOptional } = choice;
  // 쓰는 사이 크기·값이 바뀌었으면 다시 골라야 한다. 상품을 불러오는 동안은 비워 둔다
  const pickAgain = loading ? "" : "골라 주세요";
  const budgetValue = budget || (budgetOptional && !loading) ? budgetText(budget) : pickAgain;
  const area = draft.onlyDesignatedStores
    ? `${draft.stores[0]?.name ?? ""}에만`
    : `${draft.area?.name ?? ""} ${draft.distance === "SIDO" ? `· ${draft.area?.sido} 전체` : `${draft.distance}km 안`}${
        draft.stores.length
          ? ` · ${draft.stores[0].name}${draft.stores.length > 1 ? ` 외 ${draft.stores.length - 1}곳` : ""} + 근처 가게`
          : ""
      }`;
  const w = draft.pickupDate ? pickupWindow(draft.pickupDate, draft.hourFrom, now) : null;
  const time =
    draft.hourFrom !== null && draft.hourTo !== null
      ? formatHourRange(draft.hourFrom, draft.hourTo)
      : w?.shifted
        ? `${formatHour(kstHour(w.start))} 이후`
        : "아무 때나";

  // clamp = 손님이 직접 쓴 글(설명·요청 사항·직접 적은 크기): 두 줄로 줄이고 화면 녹화에서 가린다. step이 없으면 못 고치는 줄
  const rows: { label: string; value: string; step?: number; clamp?: boolean }[] = [
    ...(product ? [{ label: "상품", value: product.name }] : []),
    {
      label: "픽업",
      value: `${draft.pickupDate ? formatPickupDate(draft.pickupDate) : ""} ${time}`.trim(),
      step: 1,
    },
    { label: "받을 동네", value: area, step: draft.onlyDesignatedStores ? 1 : 2 },
    ...(draft.photos.length
      ? [
          {
            label: "참고 사진",
            value: draft.photos.some((p) => !isAllParts(p.parts ?? []))
              ? `${draft.photos.length}장 · ${draft.photos
                  .map((p, i) => `${i + 1}번 ${partsChipLabel(p.parts ?? [])}`)
                  .join(", ")}`
              : `${draft.photos.length}장`,
            step: 4,
          },
        ]
      : []),
    ...(draft.description.trim()
      ? [{ label: "설명", value: draft.description.trim(), step: 4, clamp: true }]
      : []),
    ...(draft.requestNote.trim()
      ? [{ label: "요청 사항", value: draft.requestNote.trim(), step: 5, clamp: true }]
      : []),
    {
      label: "크기",
      value: size && sizeDone ? quoteSizeText(size, product) : pickAgain,
      step: 5,
      clamp: size?.kind === "other",
    },
    { label: "예산", value: budgetValue, step: 5 },
  ];

  return (
    <div>
      <StepTitle title="이대로 보낼까요?" description="보내면 Picake가 가게에 물어봐 드려요" />
      <div className="mb-[24px] rounded-xl border border-gray-100 px-[16px] py-[4px]">
        {rows.map((r) => (
          <div
            key={r.label}
            className="flex items-start gap-[12px] border-b border-gray-50 py-[12px] text-sm last:border-b-0"
          >
            <span className="w-[64px] shrink-0 text-gray-500">{r.label}</span>
            <span
              className={cn(
                "min-w-0 flex-1 text-gray-900",
                r.clamp && ["line-clamp-2", QUOTE_NO_REPLAY],
              )}
            >
              {r.value}
            </span>
            {r.step && (
              <button
                type="button"
                className="shrink-0 text-xs text-gray-500 underline"
                onClick={() => onEdit(r.step!)}
              >
                고치기
              </button>
            )}
          </div>
        ))}
      </div>
      <DeadlineNotice draft={draft} now={now} />
      {/* 제3자 제공 안내(받는 곳·목적·항목·기간). 보내기를 누르면 동의(예약 창의 "판매자에게 전달돼요"와 같은 방식) */}
      <p className="mt-[12px] text-xs leading-[18px] text-gray-500">
        보내면 요청을 받는 가게에 이름·휴대폰 번호가 전달돼요(견적·주문 상담용). 고르지 않은
        가게에서는 요청이 끝나면 보이지 않아요.
      </p>
    </div>
  );
}
