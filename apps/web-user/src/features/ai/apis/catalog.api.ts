import { TEST_STORE_IDS } from "@/apps/web-user/common/constants/test-store.constant";
import {
  buildRegionsParam,
  matchAddressToRegion,
} from "@/apps/web-user/common/utils/region-match.util";
import {
  fetchConsumerApiResult,
  type ServerApiResult,
} from "@/apps/web-user/common/utils/server-api.util";
import {
  SalesStatus,
  type Product,
  type ProductCategoryType,
  type ProductListResponse,
  type ProductOrderMethod,
  type SortBy,
} from "@/apps/web-user/features/product/types/product.type";
import { searchKakaoAreas } from "@/apps/web-user/features/quote/apis/kakao-local.api";
import type { QuoteAreaOption } from "@/apps/web-user/features/quote/types/quote.type";
import { sidoNameOf } from "@/apps/web-user/features/quote/utils/area-from-place.util";
import type { StoreRegionsResponse } from "@/apps/web-user/features/store/types/region.type";
import type { StoreInfo, StoreListResponse } from "@/apps/web-user/features/store/types/store.type";

/**
 * AI에게 보여 줄 상품·가게·동네(서버 전용, 모두 공개 정보). 물을 때마다 새로 받는다 — Next 캐시는 시간이 지나도 첫 물음에는
 * 옛 답을 줘서(34분 전 값이 나왔다, 2027-01-02 검토) AI가 바뀐 값이나 판매를 멈춘 상품을 말할 수 있고, 검색어도 캐시에 남는다.
 * 확인용 가게(TEST_STORE_IDS)는 실제 가게가 아니라 목록에서 뺀다(sitemap과 같다). 번호로 바로 여는 것은 된다
 */
const FRESH = { revalidate: 0 };
/** 시·도와 시·군·구 이름표는 거의 바뀌지 않는다 */
const REGIONS_CACHE = { revalidate: 3600 };

/** AI가 읽고 다음에 할 일을 정할 수 있는 실패 */
export class AiToolError extends Error {}

export const SERVER_DOWN = "픽케이크 서버에 잠깐 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.";

function dataOrThrow<T>(result: ServerApiResult<T>, notFound: string): T {
  if (result.status === "ok") return result.data;
  throw new AiToolError(result.status === "not_found" ? notFound : SERVER_DOWN);
}

type QueryValue = string | number | readonly string[] | undefined;

async function fetchList<T>(path: string, query: Record<string, QueryValue>): Promise<T> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    for (const v of Array.isArray(value) ? value : [value])
      if (v !== undefined && v !== "") params.append(key, String(v));
  return dataOrThrow(await fetchConsumerApiResult<T>(`${path}?${params}`, FRESH), SERVER_DOWN);
}

interface Coords {
  latitude: number;
  longitude: number;
}

export type CakeQuery = {
  search?: string;
  regions?: string;
  productCategoryTypes?: readonly ProductCategoryType[];
  sizes?: readonly string[];
  minPrice?: number;
  maxPrice?: number;
  orderMethod?: ProductOrderMethod;
  storeId?: string;
  sortBy: `${SortBy}`;
  page: number;
  limit: number;
} & Partial<Coords>;

export async function findCakes(query: CakeQuery): Promise<{ cakes: Product[]; hasNext: boolean }> {
  const { data, meta } = await fetchList<ProductListResponse>("/products", query);
  return {
    cakes: data.filter((p) => query.storeId || !TEST_STORE_IDS.has(p.storeId)),
    hasNext: meta.hasNext,
  };
}

export type ShopQuery = {
  search?: string;
  regions?: string;
  productCategoryTypes?: readonly ProductCategoryType[];
  pickupFilterDate?: string;
  pickupFilterPeriod?: "fullday";
  sortBy: "popular" | "distance" | "latest";
  page: number;
  limit: number;
} & Partial<Coords>;

export async function findShops(
  query: ShopQuery,
): Promise<{ shops: StoreInfo[]; hasNext: boolean }> {
  const { data, meta } = await fetchList<StoreListResponse>("/store", query);
  return { shops: data.filter((s) => !TEST_STORE_IDS.has(s.id)), hasNext: meta.hasNext };
}

/** 번호 대신 화면 주소를 줘도 받는다("https://picakes.com/product/<번호>?…") */
function idFrom(value: string, path: "product" | "store" | "design"): string {
  const id = value.match(new RegExp(`/${path}/([^/?#]+)`))?.[1] ?? value;
  return encodeURIComponent(id.trim());
}

export const designIdFrom = (value: string) => idFrom(value, "design");

export async function getCake(idOrUrl: string): Promise<Product> {
  return dataOrThrow(
    await fetchConsumerApiResult<Product>(`/products/${idFrom(idOrUrl, "product")}`, FRESH),
    "그 상품을 찾지 못했어요. 지워졌거나 숨긴 상품이에요. search_cakes로 다시 찾아 주세요.",
  );
}

export async function getShop(idOrUrl: string): Promise<StoreInfo> {
  return dataOrThrow(
    await fetchConsumerApiResult<StoreInfo>(`/store/${idFrom(idOrUrl, "store")}`, FRESH),
    "그 가게를 찾지 못했어요. search_shops로 다시 찾아 주세요.",
  );
}

/** 지금 주문을 받는 가게 */
export async function getOpenShop(id: string): Promise<StoreInfo> {
  const shop = await getShop(id);
  if (shop.acceptsReservations === false) {
    throw new AiToolError(
      `${shop.name}은(는) 지금 주문을 받지 않는 가게예요. 다른 가게를 찾아 주세요.`,
    );
  }
  return shop;
}

/** 지금 팔고 있는 상품 */
export async function getCakeOnSale(id: string): Promise<Product> {
  const cake = await getCake(id);
  if (cake.salesStatus !== SalesStatus.ENABLE) {
    throw new AiToolError(
      `${cake.name}은(는) 지금 판매를 멈춘 상품이라 주문할 수 없어요. 다른 케이크를 찾아 주세요.`,
    );
  }
  return cake;
}

/** 견적을 받을 동네 후보("연남동", "강남역"). 찾지 못하면 빈 목록 */
export async function findAreas(query: string): Promise<QuoteAreaOption[]> {
  try {
    return await searchKakaoAreas(query);
  } catch {
    throw new AiToolError("동네를 찾는 서비스에 잠깐 연결하지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
}

export interface Place extends Partial<Coords> {
  /** "경기 수원" */
  label: string;
  /** 목록을 거를 값 */
  regions: string;
}

/** 손님이 말한 곳("수원", "서울 강남", "연남동", "강남역", "제주도")을 목록을 거를 동네로 */
export async function findPlace(text: string): Promise<Place> {
  const sido = sidoNameOf(text);
  const [result, [area]] = await Promise.all([
    fetchConsumerApiResult<StoreRegionsResponse>("/store/regions", REGIONS_CACHE),
    sido ? [] : findAreas(text),
  ]);
  const { regions } = dataOrThrow(result, SERVER_DOWN);
  const match = matchAddressToRegion(sido ?? area?.fullName ?? "", regions);
  if (!match) {
    throw new AiToolError(
      `"${text}"이(가) 어디인지 찾지 못했어요. 시·군·구나 동 이름으로 다시 적어 주세요(예: "서울 마포구", "연남동").`,
    );
  }
  const { label, depth1Label } = match;
  return {
    label: label === depth1Label ? label : `${depth1Label} ${label}`,
    regions: buildRegionsParam(match, regions),
    latitude: area?.latitude,
    longitude: area?.longitude,
  };
}
