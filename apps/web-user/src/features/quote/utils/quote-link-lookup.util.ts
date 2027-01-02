import { storeApi } from "@/apps/web-user/features/store/apis/store.api";
import { productApi } from "@/apps/web-user/features/product/apis/product.api";
import { SalesStatus } from "@/apps/web-user/features/product/types/product.type";
import { quoteLocalApi } from "@/apps/web-user/features/quote/apis/quote.api";
import type { QuoteDraftStore } from "@/apps/web-user/features/quote/store/quote-draft.store";
import type { QuoteAreaOption } from "@/apps/web-user/features/quote/types/quote.type";
import { pickArea } from "@/apps/web-user/features/quote/utils/area-from-place.util";
import {
  fillProduct,
  fillStore,
  toDraftStore,
  type QuoteLink,
} from "@/apps/web-user/features/quote/utils/quote-link.util";

/** 이만큼 기다려도 답이 없으면 그 칸은 비워 두고 연다(손님이 그 단계에서 고른다) */
const LOOKUP_LIMIT_MS = 4000;
/** 상품·가게는 비워 두면 물어볼 곳이 바뀌어서 더 기다린다 */
const TARGET_LIMIT_MS = 10_000;

const orNull = <T>(work: Promise<T>, limitMs = LOOKUP_LIMIT_MS): Promise<T | null> =>
  Promise.race([
    work.catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), limitMs)),
  ]);

/** 번호만 온 상품(그 가게에만)·가게의 이름과 사진을 채운다. 못 채우면 까닭을 issue에 남긴다 */
async function lookUpTarget(link: QuoteLink): Promise<QuoteLink> {
  const { productId, storeId } = link;
  if (productId) {
    const product = await orNull(productApi.getProductDetail(productId), TARGET_LIMIT_MS);
    if (!product) return { ...link, issue: "targetFailed" };
    if (product.salesStatus === SalesStatus.DISABLE) return { ...link, issue: "targetClosed" };
    return fillProduct(link, product);
  }
  if (!storeId) return link;
  const store = await orNull(storeApi.getDetail(storeId), TARGET_LIMIT_MS);
  if (!store) return { ...link, issue: "targetFailed" };
  if (store.acceptsReservations === false) return { ...link, issue: "targetClosed" };
  return fillStore(link, store);
}

/**
 * 주소에 적힌 이름 그대로 연 가게를 번호로 다시 찾는다(이미 번호로 찾은 가게면 null). 주소는 누구나 꾸밀 수 있어,
 * 다른 가게 이름을 적어 두면 손님은 그 가게에 보내는 줄 안다
 */
export async function lookUpWrittenStore(link: QuoteLink): Promise<QuoteDraftStore | null> {
  const storeId = link.init.stores?.[0]?.storeId;
  if (!storeId || link.storeId || link.productId) return null;
  return orNull(storeApi.getDetail(storeId).then(toDraftStore), TARGET_LIMIT_MS);
}

/**
 * 받을 동네: 주소에 적힌 이름("서울 마포구 연남동"), 없으면 넣은 가게가 있는 동네.
 * 같은 이름의 동네가 여럿이면 고르지 않는다(손님이 2단계에서 고른다)
 */
export async function lookUpArea({ init, areaQuery }: QuoteLink): Promise<QuoteAreaOption | null> {
  if (init.onlyDesignatedStores) return null;
  if (init.area) return init.area;
  if (areaQuery)
    return pickArea(areaQuery, (await orNull(quoteLocalApi.searchAreas(areaQuery))) ?? []);
  const store = init.stores?.[0];
  if (!store?.latitude || !store.longitude) return null;
  return orNull(quoteLocalApi.areaFromCoords(store.latitude, store.longitude));
}

/**
 * 열기 전에 먼저 찾아야 하는 주소인지: 상품·가게 번호만 왔거나, 날짜까지 온(AI가 채운) 주소라 동네를 알아야 어느 단계부터
 * 보일지 정할 수 있을 때. 화면 입구 주소는 1단계부터라 기다리지 않는다
 */
export function needsLookup({ init, productId, storeId, areaQuery }: QuoteLink): boolean {
  if (productId || storeId) return true;
  if (!init.pickupDate || init.onlyDesignatedStores || init.area) return false;
  return !!areaQuery || !!init.stores?.length;
}

/** 번호·이름만 온 상품·가게·동네를 찾아 채운 주소 */
export async function lookUpQuoteLink(link: QuoteLink): Promise<QuoteLink> {
  const found = await lookUpTarget(link);
  const area = await lookUpArea(found);
  return area ? { ...found, init: { ...found.init, area } } : found;
}
