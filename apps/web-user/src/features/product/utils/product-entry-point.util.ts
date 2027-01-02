import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import type { ProductEntryPoint } from "@/apps/web-user/common/types/analytics.type";
import { isStoreLinkSearch } from "@/apps/web-user/features/store/utils/store-link.util";

/** 목록·카드가 주소에 붙이는 값. link·direct는 상품 화면이 스스로 안다 */
type TaggedEntryPoint = Exclude<ProductEntryPoint, "link" | "direct">;

const TAGGED_ENTRY_POINTS: readonly string[] = [
  "home",
  "search",
  "category",
  "map",
  "store",
  "saved",
  "recent",
  "chat",
  "ai",
] satisfies TaggedEntryPoint[];

/** 어디서 왔는지 붙인 상품 주소. 상품으로 가는 길을 새로 만들면 이것을 쓴다(안 붙이면 direct로 세진다) */
export function productHrefFrom(productId: string, from: TaggedEntryPoint): string {
  return `${PATHS.PRODUCT.DETAIL(productId)}?entry_point=${from}`;
}

/** 상품 화면 주소(? 뒤)로 어디서 왔는지 */
export function readProductEntryPoint(search: string): ProductEntryPoint {
  if (isStoreLinkSearch(search)) return "link";
  const tagged = new URLSearchParams(search).get("entry_point");
  return tagged && TAGGED_ENTRY_POINTS.includes(tagged) ? (tagged as TaggedEntryPoint) : "direct";
}
