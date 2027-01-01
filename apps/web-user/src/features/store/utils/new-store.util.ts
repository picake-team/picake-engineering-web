import { TEST_STORE_IDS } from "@/apps/web-user/common/constants/test-store.constant";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

/** 홈 "새로 들어온 가게"에 보이는 기간(배민 "신규"·네이버 "새로 오픈"과 같은 90일) */
export const NEW_STORE_DAYS = 90;
/** 카드에 사진 세 장이 들어가서, 케이크를 셋은 올린 가게부터 */
export const NEW_STORE_PHOTOS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 홈에 보일 새 가게: 확인용 가게를 빼고, 만든 지 90일 안, 케이크 사진 세 장부터(2027-01-02) */
export function pickNewStores(stores: readonly StoreInfo[], now = Date.now()): StoreInfo[] {
  return stores.filter(
    (store) =>
      !TEST_STORE_IDS.has(store.id) &&
      store.productRepresentativeImages.length >= NEW_STORE_PHOTOS &&
      now - new Date(store.createdAt).getTime() < NEW_STORE_DAYS * DAY_MS,
  );
}
