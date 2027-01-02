import { withShortSido } from "@/apps/web-user/common/constants/sido.constant";
import { cutText } from "@/apps/web-user/common/utils/cut-text.util";
import type { DesignPart } from "@/apps/web-user/features/design/types/design.type";
import { DESIGN_PART_ORDER } from "@/apps/web-user/features/design/utils/design-fill.util";
import { designPhotos } from "@/apps/web-user/features/design/utils/design.util";
import {
  QUOTE_DISTANCE_STOPS,
  QUOTE_LIMITS,
} from "@/apps/web-user/features/quote/constants/quote.constant";
import type {
  QuoteDraft,
  QuoteDraftStore,
} from "@/apps/web-user/features/quote/store/quote-draft.store";
import type { Product } from "@/apps/web-user/features/product/types/product.type";
import type { QuoteRequestEntry } from "@/apps/web-user/features/quote/types/quote.type";
import { areaOption } from "@/apps/web-user/features/quote/utils/area-from-place.util";
import type { QuoteBudget } from "@/apps/web-user/features/quote/utils/quote-budget.util";
import { choiceFor } from "@/apps/web-user/features/quote/utils/quote-choice.util";
import { quoteProductId } from "@/apps/web-user/features/quote/utils/quote-draft.util";
import { buildQuoteNewHref } from "@/apps/web-user/features/quote/utils/quote-href.util";
import {
  fromYmd,
  lastPickupYmd,
  pickupWindow,
  todayKstYmd,
  toYmd,
} from "@/apps/web-user/features/quote/utils/quote-time.util";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

/**
 * 내용을 채운 견적 요청서 주소(/quote/new?…) 읽기.
 * - 화면 입구(홈·가게·지도·디자인·상품)가 넘겨주는 값
 * - 챗GPT·클로드 같은 AI가 손님과 나눈 내용을 채워 주는 주소(기획 I-110, entry=AI). 형식은 /llms.txt와 MCP(/mcp)가 AI에게 알려 준다
 * - 로그인이 튕긴 앱 안 브라우저에서 다른 브라우저로 이어 쓰는 주소(quoteLinkFromDraft)
 *
 * 누구나 꾸밀 수 있는 주소라 값마다 모양과 범위를 본다. 틀린 값은 그 칸만 비우고, 손님이 그 단계에서 고른다.
 * 보내기는 늘 손님이 확인 화면에서 누른다 — 주소만으로는 아무것도 보내지 않는다.
 */
export interface QuoteLink {
  /** 요청서에 바로 넣을 값 */
  init: Partial<QuoteDraft>;
  /** 이름만 온 동네("서울 마포구 연남동"). 위치는 화면이 찾는다 */
  areaQuery: string | null;
  /** 번호만 온 상품·가게. 이름·사진은 화면이 찾는다(quote-link-lookup.util) */
  productId: string | null;
  storeId: string | null;
  /** "이 가게에만"(only=1) */
  only: boolean;
  /** 쓰던 요청서가 있을 때 창에 보일 상품 이름 */
  productName: string | null;
  /** 주소에 적힌 크기·예산. 고를 수 있는 칸이 상품마다 달라, 상품을 찾으면 그 칸으로 다시 맞춘다(fillProduct) */
  wish: { size: string; budget: QuoteBudget | null };
  /** 주소의 날짜·시각에는 받을 수 없어(지금부터 3시간 안) 시간을 다시 골라야 하는지 */
  tooSoon: boolean;
  /**
   * 주소에 있었지만 담지 못해 손님에게 알릴 것. 모르고 보내면 그 가게가 아니라 근처 가게에 이름·번호가 간다
   * - targetFailed: 상품·가게를 불러오지 못했다 · targetClosed: 주문을 받지 않는다(판매 중지)
   * - notMoved: 다른 브라우저로 옮기며 빠졌다(quoteLinkFromDraft)
   */
  issue: "targetFailed" | "targetClosed" | "notMoved" | null;
}

const ENTRIES: readonly QuoteRequestEntry[] = [
  "HOME",
  "SEARCH",
  "MAP",
  "STORE",
  "MYPAGE",
  "DESIGN",
  "PRODUCT",
  "AI",
];

/** 상품 사진이 올라가는 주소(next.config images와 같은 곳). 꾸민 주소로 바깥 그림이 요청서에 뜨지 않게 이것만 받는다 */
const PRODUCT_PHOTO_URL = /^https:\/\/static(-staging|-production)?\.picakes\.com\//;
const PRODUCT_NAME_MAX = 50;

function readInt(value: string | null, min: number, max: number): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= min && n <= max ? n : null;
}

/** 오늘부터 고를 수 있는 마지막 날까지. 2월 30일처럼 없는 날은 버린다 */
function readDate(value: string | null, now: Date): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || toYmd(fromYmd(value)) !== value) return null;
  return value >= todayKstYmd(now) && value <= lastPickupYmd(now) ? value : null;
}

/** 시각은 정시(0~24). "부터"만 오면 한 시간 동안으로 본다 */
function readHours(params: URLSearchParams): Pick<QuoteDraft, "hourFrom" | "hourTo"> | null {
  const hourFrom = readInt(params.get("hourFrom"), 0, 23);
  if (hourFrom === null) return null;
  return { hourFrom, hourTo: readInt(params.get("hourTo"), hourFrom + 1, 24) ?? hourFrom + 1 };
}

/** 말로 한 예산 그대로(원). 한쪽만 와도 되고, 거꾸로 적었으면 바로잡는다 */
function readBudget(params: URLSearchParams): QuoteBudget | null {
  const read = (key: string) => readInt(params.get(key), 1, Number.MAX_SAFE_INTEGER);
  const [min, max] = [read("budgetMin"), read("budgetMax")];
  if (min === null && max === null) return null;
  return min !== null && max !== null && min > max ? { min: max, max: min } : { min, max };
}

const isKoreaCoord = (lat: number, lng: number) => lat > 30 && lat < 45 && lng > 120 && lng < 135;

function readStore(params: URLSearchParams): QuoteDraftStore | null {
  const storeId = params.get("storeId");
  const placeId = params.get("kakaoPlaceId");
  const name = params.get("name");
  if (!name || (!storeId && !placeId)) return null;
  const num = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined);
  const where = {
    name,
    address: params.get("address") ?? undefined,
    latitude: num("lat"),
    longitude: num("lng"),
  };
  if (storeId) return { key: `store:${storeId}`, storeId, isPicakeStore: true, ...where };
  return {
    key: `place:${placeId}`,
    kakaoPlaceId: placeId!,
    isPicakeStore: false,
    ...where,
    phone: params.get("phone") ?? undefined,
    placeUrl: params.get("placeUrl") ?? undefined,
  };
}

/** 상품에서 연 요청서에 채워 두는 설명 */
export const productLine = (productName: string) =>
  `${cutText(productName.trim(), PRODUCT_NAME_MAX)} 디자인으로 부탁드려요.`;

/** 상품 사진의 번호 앞부분(그 상품이 사라지면 이 사진만 골라 뺀다) */
export const productPhotoIdPrefix = (productId: string) => `product-${productId}-`;

/**
 * 상품으로 채운다(기획 I-01 상품 화면 "이 디자인으로 견적 받기"와 같은 모양): 그 상품 사진이 첫 장,
 * 설명 첫 줄은 "○○ 디자인으로 부탁드려요."
 */
export function withProduct(
  init: Partial<QuoteDraft>,
  product: { id: string; name: string | null; photo: string | null },
): Partial<QuoteDraft> {
  const { photo } = product;
  const line = product.name ? productLine(product.name) : "";
  const text = init.description ?? "";
  return {
    ...init,
    productId: product.id,
    ...(photo
      ? {
          photos: [
            {
              id: `${productPhotoIdPrefix(product.id)}${Date.now()}`,
              dataUrl: photo,
              remoteUrl: photo,
              parts: ["ALL" as const],
            },
            ...(init.photos ?? []),
          ].slice(0, QUOTE_LIMITS.MAX_PHOTOS),
        }
      : {}),
    ...(line && !text.startsWith(line)
      ? { description: cutText(text ? `${line}\n${text}` : line, QUOTE_LIMITS.DESCRIPTION_MAX) }
      : {}),
  };
}

/** 번호만 온 상품을 찾은 값으로 채운다: 그 가게에만, 그 상품 사진·크기로(화면은 quote-link-lookup.util, AI 연결은 서버가 찾는다) */
export function fillProduct(link: QuoteLink, product: Product): QuoteLink {
  const store: QuoteDraftStore = {
    key: `store:${product.storeId}`,
    storeId: product.storeId,
    name: product.storeName,
    isPicakeStore: true,
    address: product.pickupRoadAddress || product.pickupAddress,
    latitude: product.pickupLatitude,
    longitude: product.pickupLongitude,
  };
  return {
    ...link,
    productName: product.name,
    init: withProduct(
      {
        ...link.init,
        ...choiceFor(link.wish, product),
        onlyDesignatedStores: true,
        stores: [store],
      },
      { id: product.id, name: product.name, photo: product.images[0] ?? null },
    ),
  };
}

type FoundStore = Pick<
  StoreInfo,
  "id" | "name" | "roadAddress" | "address" | "latitude" | "longitude"
>;

/** 번호로 찾은 가게 → 요청서에 넣을 가게 */
export const toDraftStore = ({ id, name, ...store }: FoundStore): QuoteDraftStore => ({
  key: `store:${id}`,
  storeId: id,
  name,
  isPicakeStore: true,
  address: store.roadAddress || store.address,
  latitude: store.latitude,
  longitude: store.longitude,
});

/** 번호만 온 가게를 찾은 값으로 채운다. only=1이면 그 가게에만 */
export const fillStore = (link: QuoteLink, store: FoundStore): QuoteLink => ({
  ...link,
  init: {
    ...link.init,
    ...(link.only ? { onlyDesignatedStores: true } : {}),
    stores: [toDraftStore(store)],
  },
});

/** 주소에서 채울 값을 읽는다. 채울 것이 없는 주소면 null(쓰던 요청서를 그대로 연다) */
export function readQuoteLink(params: URLSearchParams, now: Date): QuoteLink | null {
  const entry = ENTRIES.find((e) => e === params.get("entry")?.toUpperCase()) ?? null;
  const date = readDate(params.get("date"), now);
  if (!entry && !date) return null;
  let init: Partial<QuoteDraft> = { entry };

  // 언제
  const hours = readHours(params);
  const tooSoon = !!date && !pickupWindow(date, hours?.hourFrom ?? null, now);
  if (date) init.pickupDate = date;
  if (date && hours && !tooSoon) Object.assign(init, hours);

  // 어디서
  const store = readStore(params);
  const only = params.get("only") === "1";
  if (store) init.stores = [store];
  if (store && only) init.onlyDesignatedStores = true;
  const area = params.get("area")?.trim() || null;
  const [lat, lng] = [Number(params.get("areaLat")), Number(params.get("areaLng"))];
  const located = area && isKoreaCoord(lat, lng) ? areaOption(withShortSido(area), lat, lng) : null;
  if (located) init.area = located;
  const distance = QUOTE_DISTANCE_STOPS.find(
    (d) => String(d) === params.get("distance")?.toUpperCase(),
  );
  if (distance) init.distance = distance;

  // 어떤 케이크. 디자인은 번호(?designId=a,b), 가져올 것은 parts(없으면 전체)
  const q = params.get("q");
  if (q) init.description = cutText(q, QUOTE_LIMITS.DESCRIPTION_MAX);
  const wanted = (params.get("parts") ?? "").split(",");
  const parts: DesignPart[] = DESIGN_PART_ORDER.filter((p) => wanted.includes(p));
  const photos = designPhotos(
    (params.get("designId") ?? "").split(",").filter(Boolean),
    parts.length ? parts : ["ALL"],
  ).slice(0, QUOTE_LIMITS.MAX_PHOTOS);
  if (photos.length) init.photos = photos;

  // 상품: 가게까지 다 온 주소면 바로 채우고, 번호만 왔으면 화면이 찾는다
  const productId = params.get("productId");
  const productName = cutText(params.get("productName")?.trim() ?? "", PRODUCT_NAME_MAX) || null;
  const isProductReady = !!productId && !!store?.storeId && only;
  if (isProductReady) {
    const photo = params.get("photo");
    init = withProduct(init, {
      id: productId,
      name: productName,
      photo: photo && PRODUCT_PHOTO_URL.test(photo) ? photo : null,
    });
  }

  // 크기·예산·요청 사항. 상품까지 다 온 주소의 크기·예산은 화면에서 고른 칸 그대로다
  const wish = { size: params.get("size")?.trim() ?? "", budget: readBudget(params) };
  init = { ...init, ...choiceFor(wish, null) };
  if (isProductReady) {
    init.productSizeId = params.get("sizeId");
    init.sizeText = params.get("sizeText");
    init.budgetMin = wish.budget?.min ?? null;
    init.budgetMax = wish.budget?.max ?? null;
  }
  const note = params.get("note")?.trim();
  if (note) init.requestNote = cutText(note, QUOTE_LIMITS.REQUEST_NOTE_MAX);

  return {
    init,
    areaQuery: located ? null : area,
    productId: isProductReady ? null : productId,
    storeId: store || productId ? null : params.get("storeId"),
    only,
    productName,
    wish,
    tooSoon,
    issue: params.has("lost") ? "notMoved" : null,
  };
}

/**
 * 주소로 연 요청서에서 처음 보일 단계: 아직 비어 있는 첫 단계, 다 찼으면 확인(6).
 * 화면 입구 주소에는 날짜가 없어 늘 1단계부터다. 상품에서 연 요청은 예산을 안 골라도 된다(quoteChoice와 같은 기준)
 */
export function firstEmptyStep({ init, tooSoon }: QuoteLink): number {
  if (!init.pickupDate || tooSoon) return 1;
  if (!init.onlyDesignatedStores && !init.area) return 2;
  if (!init.photos?.length && !init.description?.trim()) return 4;
  const hasSize = init.size || init.productSizeId || init.sizeText?.trim();
  if (!hasSize || !(init.productId || init.budgetMin || init.budgetMax)) return 5;
  return 6;
}

/** 주소를 짧게 지울 때 남길 것: 어디서 왔는지(utm)는 방문 통계가 읽는다(PostHog는 화면이 뜬 뒤 불러온다) */
export function keptQuery(params: URLSearchParams): string {
  const utm = new URLSearchParams([...params].filter(([key]) => key.startsWith("utm_")));
  return utm.size ? `?${utm}` : "";
}

/**
 * 쓰던 요청서를 담은 주소. 로그인이 튕긴 앱 안 브라우저(ChatGPT 아이폰)에서 Safari로 옮겨 이어 쓸 때 —
 * 기기에 남긴 요청서는 브라우저마다 따로라, 주소에 담지 않으면 Safari에서는 빈 요청서가 열린다.
 * 직접 올린 사진과 두 번째 가게부터는 담지 못해, 빠졌다는 표시(lost)를 남기고 연 화면이 알린다
 */
export function quoteLinkFromDraft(d: QuoteDraft): string {
  const store = d.stores[0];
  const productId = quoteProductId(d);
  const productPhoto = productId && d.photos.find((p) => p.remoteUrl)?.remoteUrl;
  const designs = d.photos.filter((p) => p.designId);
  const isPhotoLost = d.photos.length > designs.length + (productPhoto ? 1 : 0);
  const parts = new Set(designs.map((p) => (p.parts ?? ["ALL"]).join(",")));
  return buildQuoteNewHref(d.entry, {
    date: d.pickupDate,
    hourFrom: d.hourFrom,
    hourTo: d.hourTo,
    distance: d.onlyDesignatedStores ? null : d.distance,
    size: d.size,
    sizeId: d.productSizeId,
    sizeText: d.sizeText,
    budgetMin: d.budgetMin,
    budgetMax: d.budgetMax,
    designId: designs.map((p) => p.designId).join(","),
    parts: parts.size === 1 ? [...parts][0] : null,
    storeId: store?.storeId,
    kakaoPlaceId: store?.kakaoPlaceId,
    name: store?.name,
    address: store?.address,
    lat: store?.latitude,
    lng: store?.longitude,
    phone: store?.phone,
    placeUrl: store?.placeUrl,
    only: d.onlyDesignatedStores ? 1 : null,
    lost: isPhotoLost || d.stores.length > 1 ? 1 : null,
    productId,
    photo: productPhoto,
    area: d.onlyDesignatedStores ? null : (d.area?.fullName ?? d.area?.name),
    areaLat: d.onlyDesignatedStores ? null : d.area?.latitude,
    areaLng: d.onlyDesignatedStores ? null : d.area?.longitude,
    q: d.description.trim(),
    note: d.requestNote.trim(),
  });
}
