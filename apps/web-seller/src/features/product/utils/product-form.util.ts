import type { ProductResponseDto } from "@/apps/web-seller/features/product/types/product.dto";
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
