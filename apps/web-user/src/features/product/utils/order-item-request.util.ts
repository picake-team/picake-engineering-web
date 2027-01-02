import type { CreateOrderItemRequest } from "@/apps/web-user/features/order/types/order.type";
import type { OrderItem } from "@/apps/web-user/features/product/components/sections/reservation-bottom-sheet/types";
import type {
  CakeSizeOption,
  CustomOption,
} from "@/apps/web-user/features/product/types/product.type";
import { sizeOptionLabel } from "@/apps/web-user/features/product/utils/cake-size.util";
import { toOrderItemOptionInputs } from "@/apps/web-user/features/product/utils/custom-option.util";

/**
 * 예약 창의 상품 한 줄을 서버로 보낼 모양으로. 예약 창과 AI가 대신 예약하기(features/ai/mcp)가 같이 쓴다.
 * 이름·가격은 서버가 번호로 다시 계산한다. 맛은 추가 옵션으로 options에 들어간다
 */
export function toOrderItemRequest(
  item: OrderItem,
  sizes: CakeSizeOption[],
  options: CustomOption[],
  uploadedImageUrls?: Record<string, string[]>,
): CreateOrderItemRequest {
  const size = sizes.find((option) => option.id === item.sizeId);
  return {
    ...(size && {
      sizeId: size.id,
      sizeDisplayName: sizeOptionLabel(size),
      sizeLengthCm: size.lengthCm,
      sizeDescription: size.description,
      sizePrice: size.price,
    }),
    options: toOrderItemOptionInputs(options, item.selections, uploadedImageUrls),
    ...(item.requestMessage && { requestMessage: item.requestMessage }),
    quantity: item.quantity,
  };
}
