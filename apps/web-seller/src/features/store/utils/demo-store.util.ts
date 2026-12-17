/**
 * 예시 스토어(가입 뒤 스토어를 만들기 전에 먼저 둘러보는 가게, 2026-12-17) 판단.
 */
interface StoreLike {
  id: string;
  isDemo?: boolean;
}

/** 스토어가 예시 스토어뿐인지(예시 주문은 탈퇴를 막지 않는다 — 서버도 같이 지운다) */
export function hasOnlyDemoStores(stores: StoreLike[]): boolean {
  return stores.length > 0 && stores.every((store) => store.isDemo === true);
}

/**
 * 주소의 스토어가 내 스토어 목록에 없는지. 목록을 다 받았고 새로 받는 중이 아닐 때만 정한다
 * (받는 중의 옛 목록으로 막 만든 스토어를 없다고 보지 않게).
 */
export function isStoreMissing(params: {
  storeId: string | undefined;
  stores: StoreLike[];
  isSuccess: boolean;
  isFetching: boolean;
  hasNextPage: boolean;
}): boolean {
  const { storeId, stores, isSuccess, isFetching, hasNextPage } = params;
  if (!storeId || !isSuccess || isFetching || hasNextPage) return false;
  return !stores.some((store) => store.id === storeId);
}
