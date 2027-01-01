import {
  CakeSizeDisplayName,
  EnableStatus,
  type ProductResponseDto,
  type UpdateProductRequestDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import type { FieldGroups } from "@/apps/web-seller/common/utils/form-rebase.util";
import type { ProductForm } from "@/apps/web-seller/features/product/types/product.ui";
import { newCakeSize } from "@/apps/web-seller/features/product/utils/cake-size.util";
import { renumberSizes } from "@/apps/web-seller/features/product/utils/size-price.util";

/** 새 상품의 처음 값 */
export const defaultProductForm: ProductForm = {
  images: [],
  name: "",
  originalPrice: undefined,
  salePrice: undefined,
  salesStatus: EnableStatus.ENABLE,
  visibilityStatus: EnableStatus.ENABLE,
  // 1호부터: 전에는 "도시락"으로 시작해 상품마다 바꿔야 했다(2027-01-02)
  cakeSizeOptions: [newCakeSize(CakeSizeDisplayName.SIZE_1)],
  // 상품 유형은 판매자가 반드시 고르도록 비워 둔다
  productType: undefined,
  orderMethod: "RESERVATION",
  customOptions: [],
  productCategoryTypes: [],
  searchTags: [],
  detailDescription: "",
  productNoticeFoodType: "",
  productNoticeProducer: "",
  productNoticeOrigin: "",
  productNoticeAddress: "",
  productNoticeManufactureDate: "",
  productNoticeExpirationDate: "",
  productNoticePackageCapacity: "",
  productNoticePackageQuantity: "",
  productNoticeIngredients: "",
  productNoticeCalories: "",
  productNoticeSafetyNotice: "",
  productNoticeGmoNotice: "",
  productNoticeImportNotice: "",
  productNoticeCustomerService: "",
};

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

function withoutId<T extends { id?: string }>(row: T): T {
  const copy = { ...row };
  delete copy.id;
  return copy;
}

/**
 * 만든 상품에서 복사: 사진과 이름만 빼고 모두(가격·사이즈·추가 옵션·설명·원산지·분류·태그). 사진·이름은 지금 적어 둔 것을 그대로 둔다.
 * 번호(id)는 그 상품 것이라 옵션은 빼고, 사이즈는 새로 붙인다(사이즈마다 다른 추가금이 사이즈 번호를 가리킨다).
 * 판매·노출 상태는 새 상품 값 그대로.
 */
export function copyProductIntoForm(form: ProductForm, product: ProductResponseDto): ProductForm {
  const source = toProductForm(product);
  const { sizes, options } = renumberSizes(source.cakeSizeOptions, source.customOptions);
  return {
    ...source,
    images: form.images,
    name: form.name,
    salesStatus: form.salesStatus,
    visibilityStatus: form.visibilityStatus,
    cakeSizeOptions: sizes,
    customOptions: options.map((option) => ({
      ...withoutId(option),
      ...(option.choices ? { choices: option.choices.map(withoutId) } : {}),
    })),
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
 * 화면에 보이는 정가와 상관없이 "판매가는 정가보다 클 수 없어요"로 막혔다), 사이즈·추가 옵션(추가금이 사이즈마다 다를 수 있다)
 */
export const PRODUCT_FIELD_GROUPS: FieldGroups<ProductForm> = [
  ["productType", "orderMethod"],
  ["originalPrice", "salePrice"],
  ["cakeSizeOptions", "customOptions"],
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
