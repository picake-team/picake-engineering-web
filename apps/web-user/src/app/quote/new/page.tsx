"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cutText } from "@/apps/web-user/common/utils/cut-text.util";
import { Icon } from "@/apps/web-user/common/components/icons";
import { Button } from "@/apps/web-user/common/components/buttons/Button";
import { BottomSheet } from "@/apps/web-user/common/components/bottom-sheets/BottomSheet";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { isGoneError } from "@/apps/web-user/common/utils/keep-placeholder.util";
import { navigateBack } from "@/apps/web-user/common/utils/navigate-back.util";
import { useAuthStore } from "@/apps/web-user/common/store/auth.store";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import { useLoginSheetStore } from "@/apps/web-user/common/store/login-sheet.store";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { recordStoreVisit } from "@/apps/web-user/features/store/utils/store-visit.util";
import type { QuoteEntryPoint, QuoteStepName } from "@/apps/web-user/common/types/analytics.type";
import { QUOTE_LIMITS } from "@/apps/web-user/features/quote/constants/quote.constant";
import {
  useQuoteDraftStore,
  type QuoteDraft,
  type QuoteDraftStore,
} from "@/apps/web-user/features/quote/store/quote-draft.store";
import {
  designImageSrc,
  designPhotos,
  getDesign,
} from "@/apps/web-user/features/design/utils/design.util";
import { isAutoFilled } from "@/apps/web-user/features/design/utils/design-fill.util";
import type { QuoteRequestEntry } from "@/apps/web-user/features/quote/types/quote.type";
import { FixedFooter } from "@/apps/web-user/features/quote/components/form/QuoteFormParts";
import {
  StepCake,
  StepConfirm,
  StepSizeBudget,
  StepStores,
  StepWhen,
  StepWhere,
} from "@/apps/web-user/features/quote/components/form/QuoteFormSteps";
import { useCreateQuoteRequest } from "@/apps/web-user/features/quote/hooks/useQuoteRequests";
import { useQuoteProduct } from "@/apps/web-user/features/quote/hooks/useQuoteProduct";
import { useQuoteStepHistory } from "@/apps/web-user/features/quote/hooks/useQuoteStepHistory";
import { quoteLocalApi } from "@/apps/web-user/features/quote/apis/quote.api";
import {
  quoteChoice,
  quoteChoiceBody,
} from "@/apps/web-user/features/quote/utils/quote-choice.util";
import { pickupWindow } from "@/apps/web-user/features/quote/utils/quote-time.util";
import {
  draftHeadline,
  hasDraftContent,
  quoteProductId,
  quoteTargetProps,
} from "@/apps/web-user/features/quote/utils/quote-draft.util";

/** 쓰던 요청서 한 줄: "11월 15일(일) 픽업 · 성수동2가 요청서를 쓰고 있었어요" */
function draftSummary(draft: QuoteDraft): string {
  const headline = draftHeadline(draft);
  return headline ? `${headline} 요청서를 쓰고 있었어요` : "쓰던 내용이 이 휴대폰에 남아 있어요";
}

const ENTRIES: QuoteRequestEntry[] = [
  "HOME",
  "SEARCH",
  "MAP",
  "STORE",
  "MYPAGE",
  "DESIGN",
  "PRODUCT",
];

const STEP_NAMES: Record<number, QuoteStepName> = {
  1: "when",
  2: "where",
  3: "stores",
  4: "cake",
  5: "size_budget",
  6: "confirm",
};

const entryPoint = (entry: QuoteRequestEntry | null): QuoteEntryPoint =>
  entry ? (entry.toLowerCase() as QuoteEntryPoint) : "direct";

/** 입구에서 넘겨준 값(?entry=STORE&only=1&storeId=… 또는 kakaoPlaceId=…&name=…, ?q=검색어) */
function readInit(params: URLSearchParams): Partial<QuoteDraft> | null {
  const entry = params.get("entry") as QuoteRequestEntry | null;
  if (!entry || !ENTRIES.includes(entry)) return null;
  const init: Partial<QuoteDraft> = { entry };
  const storeId = params.get("storeId");
  const placeId = params.get("kakaoPlaceId");
  const name = params.get("name");
  const num = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined);
  let store: QuoteDraftStore | null = null;
  if (storeId && name) {
    store = {
      key: `store:${storeId}`,
      storeId,
      name,
      isPicakeStore: true,
      address: params.get("address") ?? undefined,
      latitude: num("lat"),
      longitude: num("lng"),
    };
  } else if (placeId && name) {
    store = {
      key: `place:${placeId}`,
      kakaoPlaceId: placeId,
      name,
      isPicakeStore: false,
      address: params.get("address") ?? undefined,
      latitude: num("lat"),
      longitude: num("lng"),
      phone: params.get("phone") ?? undefined,
      placeUrl: params.get("placeUrl") ?? undefined,
    };
  }
  if (store) init.stores = [store];
  if (store && params.get("only") === "1") init.onlyDesignatedStores = true;
  const q = params.get("q");
  if (q) init.description = q;
  // 디자인 모음에서 "이 디자인으로 견적 받기"(?entry=DESIGN&designId=…)
  const designIds = (params.get("designId") ?? "").split(",").filter(Boolean);
  // 디자인 상세 "무엇을 가져갈까요?"에서 고른 것(없으면 전체)
  const PARTS = ["SHAPE", "COLOR", "DECORATION", "LETTERING"] as const;
  const parts = (params.get("parts") ?? "")
    .split(",")
    .filter((x): x is (typeof PARTS)[number] => (PARTS as readonly string[]).includes(x));
  const photos = designPhotos(designIds, parts.length ? parts : ["ALL"]).slice(
    0,
    QUOTE_LIMITS.MAX_PHOTOS,
  );
  if (photos.length) init.photos = photos;
  // 상품 화면 "이 디자인으로 견적 받기"(기획 I-01): 그 가게에만, 그 상품 사진·이름으로 채운다
  // (?entry=PRODUCT&storeId=…&name=…&only=1&productId=…&productName=…&photo=…)
  const productId = params.get("productId");
  if (entry === "PRODUCT" && productId && store?.storeId && init.onlyDesignatedStores) {
    init.productId = productId;
    const photo = params.get("photo");
    // 우리 사진 주소(상품 사진이 올라가는 곳)만 받는다 — 꾸민 주소로 바깥 그림이 요청서에 뜨지 않게
    if (photo && PRODUCT_PHOTO_URL.test(photo)) {
      init.photos = [
        {
          id: `${productPhotoIdPrefix(productId)}${Date.now()}`,
          dataUrl: photo,
          remoteUrl: photo,
          parts: ["ALL"],
        },
      ];
    }
    const description = productDescription(params.get("productName") ?? "");
    if (description) init.description = description;
  }
  return init;
}

/** 상품 화면에서 열면 채워 두는 설명 */
const productDescription = (productName: string) => {
  const name = cutText(productName.trim(), 50);
  return name && `${name} 디자인으로 부탁드려요.`;
};

/** 상품 화면에서 온 사진의 번호 앞부분(그 상품이 사라지면 이 사진만 골라 뺀다) */
const productPhotoIdPrefix = (productId: string) => `product-${productId}-`;

/** 상품 사진이 올라가는 주소(next.config images와 같은 곳) */
const PRODUCT_PHOTO_URL = /^https:\/\/static(-staging|-production)?\.picakes\.com\//;

function QuoteNewContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { draft, step, setStep, start, update, reset, setPhotos } = useQuoteDraftStore();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openLoginSheet = useLoginSheetStore((s) => s.openLoginSheet);
  const { showAlert } = useAlertStore();
  const create = useCreateQuoteRequest();
  const [hydrated, setHydrated] = useState(false);
  const [pendingInit, setPendingInit] = useState<Partial<QuoteDraft> | null>(null);
  const [pendingProductName, setPendingProductName] = useState<string | null>(null);
  // 동네 화면에서 고른 동네("서울 마포구"). 받을 동네를 그곳으로 채운다
  const areaQueryRef = useRef<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // 쓰던 요청서를 기기에서 읽은 뒤 입구 값을 반영한다
  // 저장돼 있던 요청서가 있는지는 불러온 그 순간 기준으로 본다(화면이 그린 뒤 바뀐 값으로 판단하지 않게)
  const hadDraftRef = useRef(false);
  useEffect(() => {
    const done = () => {
      const s = useQuoteDraftStore.getState();
      hadDraftRef.current = s.started && hasDraftContent(s.draft);
      setHydrated(true);
    };
    const unsub = useQuoteDraftStore.persist.onFinishHydration(done);
    if (useQuoteDraftStore.persist.hasHydrated()) done();
    return unsub;
  }, []);

  // 입구 값까지 반영한 뒤에 단계 이벤트를 보낸다(먼저 보내면 entry_point가 비거나 예전 값)
  const [initDone, setInitDone] = useState(false);
  useEffect(() => {
    if (!hydrated) return;
    setInitDone(true);
    const init = readInit(new URLSearchParams(params.toString()));
    if (!init) return;
    areaQueryRef.current = params.get("area")?.trim() || null;
    if (hadDraftRef.current) {
      setPendingInit(init);
      // 아래에서 주소를 지우므로 이어 쓰기 창에 보일 상품 이름은 지금 담아 둔다
      setPendingProductName(cutText(params.get("productName")?.trim() ?? "", 50) || null);
    } else {
      start(init);
      fillArea(init);
    }
    // 화면을 다시 받지 않고 주소만 짧게(router.replace는 그 칸에 적어 둔 단계를 지운다 — useQuoteStepHistory)
    window.history.replaceState(null, "", PATHS.QUOTE.NEW);
    // 처음 한 번만
  }, [hydrated]);

  /**
   * 받을 동네를 미리 채운다(손님이 바꿀 수 있음): "다른 가게에도 물어보기"로 들어오면 그 가게 위치,
   * 동네 화면의 "마포구 가게에 견적 물어보기"로 들어오면 고른 동네. 이미 고른 동네가 있으면 그대로 둔다
   */
  function fillArea(init: Partial<QuoteDraft>) {
    const store = init.stores?.[0];
    const areaQuery = areaQueryRef.current;
    const lookUp = () => {
      if (init.onlyDesignatedStores) return null;
      if (store?.latitude && store?.longitude)
        return quoteLocalApi.areaFromCoords(store.latitude, store.longitude);
      if (areaQuery)
        return quoteLocalApi
          .searchAreas(areaQuery)
          .then((areas) => areas.find((a) => a.fullName.startsWith(areaQuery)) ?? null);
      return null;
    };
    lookUp()
      ?.then((area) => {
        if (area && !useQuoteDraftStore.getState().draft.area) update({ area });
      })
      .catch(() => undefined);
  }

  const pendingDesign = getDesign(pendingInit?.photos?.[0]?.designId);
  // 이어 쓰기로 그 가게를 받는 가게에 더할 수 있는지. "이 가게에만" 요청서는 가게 하나만 보낼 수 있어(서버도 막음)
  // 다른 가게는 더하지 않고 쓰던 요청서를 그대로 잇는다
  const pendingStore = pendingInit?.stores?.[0];
  const pendingStoreIn = !!pendingStore && draft.stores.some((s) => s.key === pendingStore.key);
  const canAddPendingStore =
    !!pendingStore &&
    (pendingStoreIn ||
      (!draft.onlyDesignatedStores && draft.stores.length < QUOTE_LIMITS.MAX_STORES));
  // 상품 화면에서 왔고 쓰던 요청서가 있을 때 창에 보일 상품(기획 I-01). 그 가게가 받는 가게에 들어갈 때만
  // 더한다 — 서버는 받는 가게의 상품 사진만 받는다
  const pendingRemote = pendingInit?.productId ? pendingInit.photos?.[0]?.remoteUrl : undefined;
  const pendingProductPhoto =
    pendingRemote && canAddPendingStore && !draft.photos.some((p) => p.remoteUrl === pendingRemote)
      ? pendingRemote
      : undefined;
  const pendingProduct = pendingProductPhoto
    ? {
        photo: pendingProductPhoto,
        name: pendingProductName || "이 상품",
      }
    : null;
  // 상품 화면에서 연 요청서면 그 상품의 크기·값으로 묻는다
  const productId = quoteProductId(draft);
  const {
    product,
    isLoading: productLoading,
    isGone: productGone,
    refetch: refetchProduct,
  } = useQuoteProduct(productId);
  const choice = useMemo(() => quoteChoice(draft, product), [draft, product]);

  // 쓰는 사이 사장님이 상품을 내렸으면 그대로는 보낼 수 없다(서버가 막음). 상품과 그 사진만 빼고 그 가게에 이어 묻게 한다
  useEffect(() => {
    if (!initDone || pendingInit || !productId || !productGone) return;
    const rest = draft.photos.filter((p) => !p.id.startsWith(productPhotoIdPrefix(productId)));
    const removed = rest.length < draft.photos.length;
    update({ productId: null });
    if (removed) setPhotos(rest);
    showAlert({
      type: "warning",
      title: "지금은 볼 수 없는 상품이에요",
      message: `${removed ? "상품 사진은 뺐어요. " : ""}그 가게에 이어서 물어볼 수 있어요.`,
    });
  }, [initDone, pendingInit, productId, productGone]);

  // 누른 때부터 요청서를 비울 때까지(거절되면 알릴 때까지). 그 사이 또 눌러도 요청이 두 개 생기지 않게
  const [sending, setSending] = useState(false);
  const only = draft.onlyDesignatedStores;
  const order = useMemo(() => (only ? [1, 4, 5, 6] : [1, 2, 3, 4, 5, 6]), [only]);
  const position = Math.max(0, order.indexOf(step));
  const current = order[position] ?? 1;

  const hasCake = draft.photos.length > 0 || draft.description.trim().length > 0;
  const canNext = (() => {
    if (current === 1)
      return !!draft.pickupDate && !!pickupWindow(draft.pickupDate, draft.hourFrom, now);
    if (current === 2) return !!draft.area;
    if (current === 4) return hasCake;
    if (current === 5) return !productLoading && choice.ready;
    if (current === 6) return !productLoading && !sending;
    return true;
  })();

  // 단계별 이탈을 보려고 단계가 보일 때마다 한 번(같은 단계를 다시 그려도 한 번)
  const lastStepRef = useRef<string | null>(null);
  // 보낸 뒤 요청서를 비우면 1단계로 돌아가 보이지만 손님이 본 단계가 아니다
  const sentRef = useRef(false);
  useEffect(() => {
    if (!initDone || pendingInit || sentRef.current) return;
    const key = `${current}/${order.length}`;
    if (lastStepRef.current === key) return;
    lastStepRef.current = key;
    trackEvent("view_quote_step", {
      step_name: STEP_NAMES[current],
      step_number: position + 1,
      total_steps: order.length,
      entry_point: entryPoint(draft.entry),
      only_store: draft.onlyDesignatedStores,
      ...quoteTargetProps(draft),
    });
  }, [initDone, pendingInit, current, position, order.length]);

  // 휴대폰이 이미 움직임을 보여 준 이동(아이폰에서 밀어서 뒤로)에는 우리 움직임을 겹치지 않는다
  const movedRef = useRef(false);
  const stepHistory = useQuoteStepHistory({
    ready: initDone,
    step: current,
    order,
    onArrive: (to, { animated }) => {
      movedRef.current = animated;
      // 그 사이 요청서가 비워졌으면(로그아웃) 처음부터
      setStep(hasDraftContent(useQuoteDraftStore.getState().draft) ? to : 1);
    },
  });

  const goBack = () => {
    if (position > 0) return stepHistory.backTo(order[position - 1]);
    stepHistory.leave(({ noWayBack }) => {
      if (noWayBack) router.replace(PATHS.HOME);
      else navigateBack(router, { fallbackPath: PATHS.HOME });
    });
  };

  const send = () => {
    if (sending) return;
    if (!isAuthenticated) {
      openLoginSheet("quote_request");
      return;
    }
    if (!draft.pickupDate) return;
    if (!pickupWindow(draft.pickupDate, draft.hourFrom, new Date())) {
      showAlert({
        type: "warning",
        title: "시간을 다시 골라 주세요",
        message: "지금부터 3시간 안의 시각은 고를 수 없어요.",
      });
      trackEvent("fail_quote_request", {
        entry_point: entryPoint(draft.entry),
        fail_reason: "pickup_time",
        ...quoteTargetProps(draft),
      });
      stepHistory.backTo(1);
      return;
    }
    // 쓰는 사이 상품이 내려가 그 상품 사진만 넣은 요청서가 비었을 때
    if (!hasCake) {
      showAlert({
        type: "warning",
        title: "사진이나 설명을 넣어 주세요",
        message: "넣은 뒤 다시 보내 주세요.",
      });
      stepHistory.backTo(4);
      return;
    }
    // 쓰는 사이 상품이 바뀌어 골라 둔 크기·예산이 지금 칸에 없을 때
    if (!choice.ready) {
      showAlert({
        type: "warning",
        title: choice.sizeDone ? "예산을 골라 주세요" : "크기를 골라 주세요",
        message: "고른 뒤 다시 보내 주세요.",
      });
      stepHistory.backTo(5);
      return;
    }
    setSending(true);
    const entry = entryPoint(draft.entry);
    const target = quoteTargetProps(draft);
    trackEvent("request_quote_request", {
      ...target,
      entry_point: entry,
      only_store: draft.onlyDesignatedStores,
      photo_count: draft.photos.length,
      store_count: draft.stores.length,
      design_photo_count: draft.photos.filter((p) => p.designId).length,
      // 사진 보고 채우는 칸은 설명 하나(11-14부터): 채운 그대로 보내면 1
      auto_filled_count: isAutoFilled("description", draft, draft.autoFill) ? 1 : 0,
    });
    create.mutate(
      {
        photos: draft.photos,
        body: {
          pickupDate: draft.pickupDate,
          pickupHourFrom: draft.hourFrom ?? undefined,
          pickupHourTo: draft.hourTo ?? undefined,
          onlyDesignatedStores: draft.onlyDesignatedStores,
          // 보내기 화면에 "받는 가게에 이름·휴대폰 번호가 전달돼요" 안내가 있다(운영자 결정 11-13)
          shareContact: true,
          ...(draft.onlyDesignatedStores || !draft.area
            ? {}
            : {
                areaName: draft.area.name,
                areaSido: draft.area.sido,
                // 신월동처럼 같은 이름의 동이 여러 곳이라 운영자가 어디인지 알게 전체 이름도 보낸다
                ...(draft.area.fullName ? { areaFullName: draft.area.fullName.slice(0, 60) } : {}),
                areaLatitude: draft.area.latitude,
                areaLongitude: draft.area.longitude,
                ...(draft.distance === "SIDO"
                  ? { wholeSido: true }
                  : { distanceKm: draft.distance }),
              }),
          stores: draft.stores.map((s) =>
            s.storeId
              ? { storeId: s.storeId }
              : {
                  kakaoPlaceId: s.kakaoPlaceId,
                  name: s.name,
                  address: s.address,
                  latitude: s.latitude,
                  longitude: s.longitude,
                  phone: s.phone,
                  placeUrl: s.placeUrl,
                },
          ),
          description: draft.description.trim() || undefined,
          ...quoteChoiceBody(choice),
          // 개수는 묻지 않는다(운영자 11-14). 단체 주문은 요청 사항·채팅으로
          quantity: 1,
          // 맛·크림은 묻지 않는다(운영자 11-14). 원하면 요청 사항에
          requestNote: draft.requestNote.trim() || undefined,
          entry: (draft.entry === "PRODUCT" && !productId ? undefined : draft.entry) ?? undefined,
          productId,
          productOptionsVersion: product?.optionsVersion,
          photoDetails: draft.photos.length
            ? draft.photos.map((p) => ({
                designId: p.designId ?? null,
                parts: p.parts?.length ? p.parts : ["ALL"],
              }))
            : undefined,
        },
      },
      {
        onSuccess: (res) => {
          trackEvent("success_quote_request", {
            quote_request_id: res.id,
            entry_point: entry,
            ...target,
          });
          for (const { storeId } of draft.stores) {
            if (storeId) recordStoreVisit(storeId, { kind: "REQUEST_SENT" });
          }
          sentRef.current = true;
          stepHistory.leave(() => {
            reset();
            setSending(false);
            router.replace(PATHS.QUOTE.SENT(res.id));
          });
        },
        onError: async (error) => {
          trackEvent("fail_quote_request", {
            entry_point: entry,
            fail_reason: "api_error",
            ...target,
          });
          // 쓰는 사이 사장님이 상품을 고쳤을 수 있다. 다시 읽어 바뀐 크기·값을 보고 고르게 한다
          const refused = (error as { response?: { status?: number } }).response?.status === 400;
          const latest = productId && refused ? await refetchProduct() : null;
          setSending(false);
          // 상품을 내린 것은 위 productGone에서 알린다
          if (isGoneError(latest?.error)) return;
          showAlert({
            type: "error",
            title: "보내지 못했어요",
            message: getApiMessage.error(error),
          });
          if (latest?.data && latest.data.optionsVersion !== product?.optionsVersion) {
            stepHistory.backTo(5);
          }
        },
      },
    );
  };

  const next = () => {
    if (current === 6) send();
    else stepHistory.push(order[position + 1]);
  };

  // 단계를 넘기면 다음은 오른쪽에서, 뒤로는 왼쪽에서 살짝 들어온다(처음 그릴 때는 그대로)
  const prevPositionRef = useRef(position);
  const stepDirRef = useRef<"forward" | "backward" | null>(null);
  if (prevPositionRef.current !== position) {
    if (movedRef.current) stepDirRef.current = null;
    else stepDirRef.current = position > prevPositionRef.current ? "forward" : "backward";
    movedRef.current = false;
    prevPositionRef.current = position;
  }

  if (!hydrated) return null;

  return (
    // 세로로 채우는 틀: 4단계 설명 칸이 남는 높이를 채운다(운영자 11-14)
    <div className="flex min-h-screen flex-col bg-white pb-[100px] supports-[height:100dvh]:min-h-dvh">
      <header className="sticky top-0 z-10 flex h-[52px] items-center justify-between bg-white px-[16px]">
        <button type="button" aria-label={position === 0 ? "닫기" : "이전 단계"} onClick={goBack}>
          <Icon name={position === 0 ? "close" : "chevronLeft"} width={24} height={24} />
        </button>
        <span className="text-sm font-bold text-gray-900">견적 요청</span>
        <span className="w-[24px] text-right text-xs text-gray-500">
          {position + 1}/{order.length}
        </span>
      </header>
      <div
        key={current}
        className={`flex flex-1 flex-col px-[20px] pt-[24px] motion-reduce:animate-none ${
          stepDirRef.current === "forward"
            ? "animate-step-in-forward"
            : stepDirRef.current === "backward"
              ? "animate-step-in-backward"
              : ""
        }`}
      >
        {current === 1 && <StepWhen now={now} />}
        {current === 2 && <StepWhere />}
        {current === 3 && <StepStores />}
        {current === 4 && <StepCake />}
        {current === 5 && (
          <StepSizeBudget product={product} loading={productLoading} choice={choice} />
        )}
        {current === 6 && (
          <StepConfirm
            now={now}
            product={product}
            loading={productLoading}
            choice={choice}
            onEdit={(s) => stepHistory.backTo(order.includes(s) ? s : 1)}
          />
        )}
      </div>
      <FixedFooter>
        <Button
          size="lg"
          className="w-full"
          disabled={!canNext}
          loading={current === 6 && sending}
          onClick={next}
        >
          {current === 6 ? (sending ? "보내는 중…" : "견적 요청 보내기") : "다음"}
        </Button>
      </FixedFooter>
      <BottomSheet
        isOpen={pendingInit !== null}
        onClose={() => setPendingInit(null)}
        title="쓰던 요청서가 있어요"
      >
        <p className="px-[20px] pt-[4px] text-sm text-gray-500">{draftSummary(draft)}</p>
        {pendingProduct && (
          <div className="mx-[20px] mt-[14px] flex items-center gap-[10px] rounded-xl border border-gray-100 p-[10px]">
            <img
              src={pendingProduct.photo}
              alt=""
              className="h-[44px] w-[44px] shrink-0 rounded-lg bg-gray-50 object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-gray-900">{pendingProduct.name}</p>
              <p className="text-2sm text-gray-500">쓰던 요청서에 이 사진을 더할까요?</p>
            </div>
          </div>
        )}
        {pendingDesign && (
          <div className="mx-[20px] mt-[14px] flex items-center gap-[10px] rounded-xl border border-gray-100 p-[10px]">
            <img
              src={designImageSrc(pendingDesign.image.thumb)}
              alt=""
              className="h-[44px] w-[44px] shrink-0 rounded-lg bg-gray-50 object-cover"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900">{pendingDesign.name}</p>
              <p className="text-2sm text-gray-500">쓰던 요청서에 이 사진을 더할까요?</p>
            </div>
          </div>
        )}
        <div className="flex gap-[8px] px-[20px] pb-[20px] pt-[16px]">
          <Button
            variant="outline"
            size="lg"
            className="flex-1"
            onClick={() => {
              start(pendingInit ?? undefined);
              if (pendingInit) fillArea(pendingInit);
              setPendingInit(null);
            }}
          >
            새로 쓰기
          </Button>
          <Button
            size="lg"
            className="flex-1"
            onClick={() => {
              // 이어 쓰기: 쓰던 내용에 그 가게·디자인(상품) 사진을 더한다(사진은 3장까지).
              // 상품 사진(기획 I-01)은 그 가게가 받는 가게에 들어갈 때만 더한다(위 canAddPendingStore).
              // 상품 표시(productId)는 "이 가게에만" 그 가게 하나일 때만 보낸다(보낼 때 판단)
              const fromProduct = !!pendingInit?.productId;
              const extraPhotos =
                fromProduct && !pendingProduct
                  ? []
                  : (pendingInit?.photos ?? []).filter(
                      (p) =>
                        !draft.photos.some(
                          (x) =>
                            (x.designId && x.designId === p.designId) ||
                            (x.remoteUrl && x.remoteUrl === p.remoteUrl),
                        ),
                    );
              if (extraPhotos.length) {
                const room = QUOTE_LIMITS.MAX_PHOTOS - draft.photos.length;
                if (room < extraPhotos.length) {
                  showAlert({
                    type: "warning",
                    title: "사진은 3장까지예요",
                    // 단계 번호로 말하지 않는다 — "이 가게에만" 요청은 단계가 넷이라 사진 단계가 두 번째다
                    message: "'어떤 케이크인가요?' 단계에서 사진을 빼고 다시 넣어 주세요.",
                  });
                }
                if (room > 0) {
                  setPhotos([...draft.photos, ...extraPhotos.slice(0, room)]);
                  // 디자인(상품)을 보고 이어 쓴 요청은 들어온 곳을 디자인(상품)으로(기획 I-112·I-01 숫자)
                  update(
                    fromProduct
                      ? { entry: "PRODUCT", productId: pendingInit?.productId }
                      : { entry: "DESIGN" },
                  );
                  // 다른 상품으로 쓰던 것이면 채워 둔 설명의 상품 이름도 바꾼다(손님이 고쳐 쓴 글은 그대로)
                  const untouched =
                    !!product && draft.description === productDescription(product.name);
                  if (fromProduct && untouched && pendingInit?.description) {
                    update({ description: pendingInit.description });
                  }
                }
              }
              if (pendingStore && canAddPendingStore && !pendingStoreIn) {
                update({ stores: [...draft.stores, pendingStore] });
              }
              if (areaQueryRef.current && !draft.onlyDesignatedStores) fillArea({});
              setPendingInit(null);
            }}
          >
            {pendingDesign || pendingProduct ? "이 사진 더해 이어 쓰기" : "이어 쓰기"}
          </Button>
        </div>
      </BottomSheet>
    </div>
  );
}

export default function QuoteNewPage() {
  return (
    <Suspense fallback={null}>
      <QuoteNewContent />
    </Suspense>
  );
}
