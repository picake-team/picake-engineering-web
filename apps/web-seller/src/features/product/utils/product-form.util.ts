import type {
  ProductResponseDto,
  UpdateProductRequestDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import type { FieldGroups } from "@/apps/web-seller/common/utils/form-rebase.util";
import type { ProductForm } from "@/apps/web-seller/features/product/types/product.ui";

/** 서버 상품을 수정 폼 값으로 */
export function toProductForm(product: ProductResponseDto): ProductForm {
  return {
    images: product.images || [],
    name: product.name,
    originalPrice: product.originalPrice,
    salePrice: product.salePrice,
    salesStatus: product.salesStatus,
    visibilityStatus: product.visibilityStatus,
    cakeSizeOptions: product.cakeSizeOptions || [],
    customOptions: product.customOptions ?? [],
    productType: product.productType,
    orderMethod: product.orderMethod ?? "RESERVATION",
    productCategoryTypes: product.productCategoryTypes ?? [],
    searchTags: product.searchTags ?? [],
    detailDescription: product.detailDescription ?? "",
    productNoticeFoodType: product.productNoticeFoodType,
    productNoticeProducer: product.productNoticeProducer,
    productNoticeOrigin: product.productNoticeOrigin,
    productNoticeAddress: product.productNoticeAddress,
    productNoticeManufactureDate: product.productNoticeManufactureDate,
    productNoticeExpirationDate: product.productNoticeExpirationDate,
    productNoticePackageCapacity: product.productNoticePackageCapacity,
    productNoticePackageQuantity: product.productNoticePackageQuantity,
    productNoticeIngredients: product.productNoticeIngredients,
    productNoticeCalories: product.productNoticeCalories,
    productNoticeSafetyNotice: product.productNoticeSafetyNotice,
    productNoticeGmoNotice: product.productNoticeGmoNotice,
    productNoticeImportNotice: product.productNoticeImportNotice,
    productNoticeCustomerService: product.productNoticeCustomerService,
  };
}

/**
 * 폼 값이 같은지 비교할 열쇠. 상품을 다시 받아도 이 값이 그대로면 폼을 처음 값으로 되돌리지 않는다
 * (네이버 연결·해제, 찜 수처럼 폼에 없는 값만 바뀐 새로 받기가 쓰던 내용을 지우던 것, 12-23).
 */
export function productFormKey(product: ProductResponseDto): string {
  return JSON.stringify(toProductForm(product));
}

/**
 * 서버가 서로 맞춰 보는 칸 — 하나만 바뀌어도 같이 움직인다.
 * 종류·주문 받는 방법(견적 받기는 커스텀 케이크만), 정가·판매가(판매가만 보내면, 그사이 다른 기기에서 할인을 끝낸 상품은
 * 화면에 보이는 정가와 상관없이 "판매가는 정가보다 클 수 없어요"로 막혔다)
 */
export const PRODUCT_FIELD_GROUPS: FieldGroups<ProductForm> = [
  ["productType", "orderMethod"],
  ["originalPrice", "salePrice"],
];

/** 상품 수정에 보낼 수 있는 칸. 폼에만 있는 값(네이버 가져오기 번호 등)은 보내지 않는다 */
const UPDATABLE_KEYS = [
  "name",
  "images",
  "originalPrice",
  "salePrice",
  "salesStatus",
  "visibilityStatus",
  "cakeSizeOptions",
  "customOptions",
  "productType",
  "orderMethod",
  "productCategoryTypes",
  "searchTags",
  "detailDescription",
  "productNoticeFoodType",
  "productNoticeProducer",
  "productNoticeOrigin",
  "productNoticeAddress",
  "productNoticeManufactureDate",
  "productNoticeExpirationDate",
  "productNoticePackageCapacity",
  "productNoticePackageQuantity",
  "productNoticeIngredients",
  "productNoticeCalories",
  "productNoticeSafetyNotice",
  "productNoticeGmoNotice",
  "productNoticeImportNotice",
  "productNoticeCustomerService",
] as const satisfies readonly (keyof ProductForm & keyof UpdateProductRequestDto)[];

/**
 * 상품 수정 요청: 이 화면에서 고친 칸만(`changedKeys(…, PRODUCT_FIELD_GROUPS)`). 모든 칸을 화면을 연 때의 값으로 보내면,
 * 그사이 휴대폰에서 판매를 멈추거나 숨긴 것이 PC에서 설명만 고쳐 저장할 때 되돌아갔다(12-23 검토)
 */
export function toUpdateProductRequest(
  form: ProductForm,
  changed: ReadonlySet<keyof ProductForm>,
): UpdateProductRequestDto {
  return Object.fromEntries(
    UPDATABLE_KEYS.filter((key) => changed.has(key)).map((key) => [key, form[key]]),
  ) as UpdateProductRequestDto;
}
