import type { Product } from "@/apps/web-user/features/product/types/product.type";
import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";
import type { CreateQuoteRequestBody } from "@/apps/web-user/features/quote/types/quote.type";
import {
  quoteChoice,
  quoteChoiceBody,
} from "@/apps/web-user/features/quote/utils/quote-choice.util";
import { quoteProductId } from "@/apps/web-user/features/quote/utils/quote-draft.util";

/**
 * 다 채운 요청서를 서버로 보낼 모양으로. 요청서 화면과 AI가 대신 보내기(features/ai/mcp)가 같이 쓴다.
 * 사진 주소와 보내기 번호는 사진을 올리는 쪽이 더한다
 */
export function quoteRequestBody(
  draft: QuoteDraft & { pickupDate: string },
  product: Product | null,
): Omit<CreateQuoteRequestBody, "photoUrls" | "clientRequestId"> {
  const { area, distance, entry, photos } = draft;
  const only = draft.onlyDesignatedStores;
  const productId = quoteProductId(draft);
  return {
    pickupDate: draft.pickupDate,
    pickupHourFrom: draft.hourFrom ?? undefined,
    pickupHourTo: draft.hourTo ?? undefined,
    onlyDesignatedStores: only,
    // 보내기 화면에 "받는 가게에 이름·휴대폰 번호가 전달돼요" 안내가 있다(운영자 결정 11-13)
    shareContact: true,
    ...(only || !area
      ? {}
      : {
          areaName: area.name,
          areaSido: area.sido,
          // 신월동처럼 같은 이름의 동이 여러 곳이라 운영자가 어디인지 알게 전체 이름도 보낸다
          ...(area.fullName ? { areaFullName: area.fullName.slice(0, 60) } : {}),
          areaLatitude: area.latitude,
          areaLongitude: area.longitude,
          ...(distance === "SIDO" ? { wholeSido: true } : { distanceKm: distance }),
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
    ...quoteChoiceBody(quoteChoice(draft, product)),
    // 개수는 묻지 않는다(운영자 11-14). 단체 주문은 요청 사항·채팅으로
    quantity: 1,
    // 맛·크림은 묻지 않는다(운영자 11-14). 원하면 요청 사항에
    requestNote: draft.requestNote.trim() || undefined,
    entry: (entry === "PRODUCT" && !productId ? undefined : entry) ?? undefined,
    productId,
    productOptionsVersion: product?.optionsVersion,
    photoDetails: photos.length
      ? photos.map((p) => ({
          designId: p.designId ?? null,
          parts: p.parts?.length ? p.parts : ["ALL"],
        }))
      : undefined,
  };
}
