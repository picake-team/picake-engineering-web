import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

/** 견줄 꼴: 띄어쓰기·기호를 빼고, "케익"은 "케이크"로 (서버 searchSpellings와 같은 규칙) */
const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\s·.,'’\-_()]/g, "")
    .replace(/케익/g, "케이크");

/** 이보다 짧은 말("떡", "꽃")은 가게 이름을 찾는 것으로 보지 않는다 */
const MIN_LENGTH = 2;
/** 가게 이름에 흔히 들어 있어 이 말만으로는 가게를 찾는 것이 아닌 말 */
export const COMMON_STORE_WORDS = [
  "케이크",
  "떡케이크",
  "수제케이크",
  "주문제작케이크",
  "베이커리",
  "디저트",
  "공방",
];

/** 가게 이름으로 찾아볼 만한 말인지(너무 짧거나 흔한 말이면 서버에 묻지도 않는다) */
export function canBeStoreName(term: string): boolean {
  const query = plain(term);
  return query.length >= MIN_LENGTH && !COMMON_STORE_WORDS.includes(query);
}

/** 손님이 친 말이 이 가게 이름인지: 이름의 한 부분이거나("마음샘플"), 이름에 다른 말을 붙였거나("마음샘플케이크 수원") */
export function isStoreNameMatch(storeName: string, term: string): boolean {
  if (!canBeStoreName(term)) return false;
  const name = plain(storeName);
  const query = plain(term);
  return name.includes(query) || (name.length > MIN_LENGTH && query.includes(name));
}

type NamedStore = Pick<StoreInfo, "name" | "address" | "roadAddress">;

/** 친 말에서 그 가게 주소에 있는 말을 뺀다: "장안구 마음샘플" → "마음샘플" */
function withoutTown(store: NamedStore, term: string): string {
  const address = `${store.roadAddress} ${store.address}`;
  return term
    .split(/\s+/)
    .filter((word) => word.length < MIN_LENGTH || !address.includes(word))
    .join(" ");
}

export const pickNamedStores = <T extends NamedStore>(stores: readonly T[], term: string): T[] =>
  stores.filter(
    (store) =>
      isStoreNameMatch(store.name, term) || isStoreNameMatch(store.name, withoutTown(store, term)),
  );
