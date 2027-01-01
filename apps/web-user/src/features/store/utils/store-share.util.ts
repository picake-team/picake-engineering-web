import { formatStoreArea } from "@/apps/web-user/common/utils/address.util";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

/** 공유 그림에 나란히 넣는 케이크 사진 수 */
export const SHARE_PHOTO_COUNT = 3;

/** 이 가게가 만드는 것: 이름이나 소개에 떡케이크·앙금꽃이 있으면 떡케이크(손님이 "수원 떡케이크"처럼 찾는 말) */
export function storeCakeKind(store: Pick<StoreInfo, "name" | "description">): string {
  const text = `${store.name} ${store.description ?? ""}`;
  return /떡\s?케이크|앙금\s?(플라워|꽃)/.test(text) ? "떡케이크" : "주문제작 케이크";
}

/** 검색 결과·링크 미리보기에 나오는 가게 제목: "마음샘플케이크 - 수원 장안구 떡케이크"(2027-01-02, 전에는 이름만) */
export function buildStoreTitle(
  store: Pick<StoreInfo, "name" | "description" | "address" | "roadAddress">,
): string {
  const area = formatStoreArea(store.roadAddress || store.address);
  return `${store.name} - ${[area, storeCakeKind(store)].filter(Boolean).join(" ")}`;
}

/**
 * 링크 미리보기 그림 주소. 케이크 사진이 세 장부터면 나란히 놓은 그림(app/store/[storeId]/share-image), 적으면 사진 한 장,
 * 사진이 없으면 로고. 전에는 로고가 먼저라 카카오톡에 케이크가 안 보였다(2027-01-02).
 * 사진이 바뀌면 주소 끝 v도 바뀌어 메신저·CDN이 새 그림을 받는다
 */
export function storeShareImage(store: StoreInfo): string | null {
  const photos = store.productRepresentativeImages.slice(0, SHARE_PHOTO_COUNT);
  if (photos.length < SHARE_PHOTO_COUNT) return photos[0]?.imageUrl ?? store.logoImageUrl ?? null;
  const version = photos
    .map((p) => p.imageUrl.match(/uploads\/\d+_([0-9a-f]{8})/)?.[1] ?? p.productId.slice(-8))
    .join("");
  return `${PATHS.STORE.DETAIL(store.id)}/share-image?v=${version}`;
}
