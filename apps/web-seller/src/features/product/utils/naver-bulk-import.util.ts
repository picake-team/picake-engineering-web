/**
 * 네이버에 올린 상품 여러 개를 한꺼번에 만들기(2027-01-02, 이미 네이버에 있는 상품을 하나씩 다시 적지 않게).
 * 사진과 가격이 다 있는 상품(스마트스토어·사진이 있는 메뉴)만 만든다. 네이버 예약 상품은 옵션이 있어 하나씩 가져온다.
 * 연결한 매장에서 읽거나, 사장님이 올린 스마트스토어 파일에서 읽는다(smartstore-file.util).
 * 만든 상품은 모두 숨김이라 사장님이 확인한 뒤에만 손님에게 보인다.
 */
import {
  EnableStatus,
  ProductCategoryType,
  ProductType,
  type CakeSizeOptionDto,
  type CreateProductRequestDto,
  type CustomOptionDto,
  type ProductOrderMethod,
  type ProductResponseDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import type { NaverProductListItemDto } from "@/apps/web-seller/features/product/types/product-naver.dto";
import { defaultProductForm } from "@/apps/web-seller/features/product/utils/product-form.util";
import { sizeFromHint } from "@/apps/web-seller/features/product/utils/naver-product.util";

/** 한꺼번에 만들 상품. 파일에서 읽은 것은 정가·추가 사진·사이즈·옵션까지 있다 */
export interface BulkImportItem extends NaverProductListItemDto {
  file?: {
    originalPrice: number;
    imageUrls: string[];
    /** 사이즈를 고르는 옵션에서 읽은 것 */
    sizes?: CakeSizeOptionDto[];
    options: CustomOptionDto[];
    /** 옵션이 있는데 그대로 옮길 수 없어 뺐음 */
    optionsSkipped: boolean;
  };
}

/** 한꺼번에 만들 수 있는 모양인지(이미 가져온 것 포함) */
export const isBulkCandidate = (item: NaverProductListItemDto): boolean =>
  item.source !== "BOOKING" && !!item.price && !!item.imageUrl && !item.isClosed;

/** 지금 만들 수 있는지(이미 가져온 것은 빼고) */
export const canBulkImport = (item: NaverProductListItemDto): boolean =>
  isBulkCandidate(item) && !item.linkedProduct;

/** 모든 상품에 똑같이 넣을 것 */
export interface BulkCommonValues {
  productType?: ProductType;
  orderMethod: ProductOrderMethod;
  size: CakeSizeOptionDto;
  origin: string;
}

/** 처음 값: 만든 상품이 있으면 가장 최근 것과 같게 */
export function initialBulkCommon(latest?: ProductResponseDto): BulkCommonValues {
  const size = latest?.cakeSizeOptions?.[0];
  return {
    productType: latest?.productType,
    orderMethod: latest?.orderMethod ?? "RESERVATION",
    size: size
      ? {
          visible: EnableStatus.ENABLE,
          displayName: size.displayName,
          topDisplayName: size.topDisplayName,
          lengthCm: size.lengthCm,
          price: 0,
          description: size.description ?? "",
          minPeople: size.minPeople,
          maxPeople: size.maxPeople,
        }
      : defaultProductForm.cakeSizeOptions[0],
    origin: latest?.productNoticeOrigin ?? "",
  };
}

/** 지름을 안 넣었는지(2단은 지름 칸이 없다) */
export const needsLength = (size: CakeSizeOptionDto): boolean =>
  !size.topDisplayName && !(size.lengthCm > 0);

/** 빠진 것 한 줄(없으면 null) */
export function getBulkCommonProblem(common: BulkCommonValues): string | null {
  if (!common.productType) return "종류를 골라 주세요";
  if (needsLength(common.size)) return "지름(cm)을 넣어 주세요";
  if (!common.origin.trim()) return "원산지를 넣어 주세요";
  return null;
}

/**
 * 상품 이름에서 읽는 분류. 손님이 거르기에서 찾는 말이라 비워 두면 안 나온다.
 * 이름에 그대로 적힌 말만 본다(짐작하지 않는다). 사장님이 상품 화면에서 바꿀 수 있다.
 */
const CATEGORY_WORDS: [ProductCategoryType, RegExp][] = [
  [ProductCategoryType.BIRTHDAY, /생일/],
  [ProductCategoryType.COUPLE, /기념일|연인|커플/],
  [ProductCategoryType.THANKS, /부모님|어버이|환갑|회갑|칠순|고희|팔순|생신/],
  [ProductCategoryType.BABY, /백일|돌잔치|첫돌|(^|[\s·,/])돌(?=$|[\s·,/])/],
  [ProductCategoryType.CONGRATS, /축하|합격|승진|전역|졸업|입학|개업/],
  [ProductCategoryType.WEDDING, /결혼|웨딩|프로포즈|브라이덜/],
  [ProductCategoryType.LETTERING, /레터링/],
  [ProductCategoryType.PHOTO, /포토|사진/],
  [ProductCategoryType.CHARACTER, /캐릭터/],
  [ProductCategoryType.FLOWER, /플라워|꽃/],
  [ProductCategoryType.FRESH_FLOWER, /생화/],
  [ProductCategoryType.RIBBON, /리본/],
  [ProductCategoryType.HEART, /하트/],
  [ProductCategoryType.TWO_TIER, /2단|이단/],
];

export const categoriesFromName = (name: string): ProductCategoryType[] =>
  CATEGORY_WORDS.filter(([, words]) => words.test(name)).map(([category]) => category);

/** 스마트스토어 상품 번호가 있는 열쇠. 메뉴·번호 없는 파일은 순번뿐이라 나중에 같은 상품인지 알 수 없다 */
const hasProductNo = (itemKey: string) => itemKey.startsWith("shop-");

/** 네이버 상품 하나를 등록 요청으로. 사진은 Picake에 옮긴 주소 */
export function toBulkCreateRequest({
  storeId,
  item,
  images,
  common,
}: {
  storeId: string;
  item: BulkImportItem;
  images: string[];
  common: BulkCommonValues;
}): CreateProductRequestDto {
  const productType = common.productType ?? ProductType.CUSTOM_CAKE;
  const price = item.price ?? 0;
  return {
    ...defaultProductForm,
    storeId,
    name: item.name.trim(),
    images,
    originalPrice: item.file?.originalPrice ?? price,
    salePrice: price,
    visibilityStatus: EnableStatus.DISABLE,
    productType,
    // 기본 케이크는 정해진 디자인이라 예약만 받는다(기획 I-01)
    orderMethod: productType === ProductType.CUSTOM_CAKE ? common.orderMethod : "RESERVATION",
    cakeSizeOptions: item.file?.sizes ?? [sizeFromHint(item.sizeHint, common.size)],
    customOptions: item.file?.options ?? [],
    productCategoryTypes: categoriesFromName(item.name),
    productNoticeOrigin: common.origin.trim(),
    ...(hasProductNo(item.itemKey) ? { naverBizItemId: item.itemKey } : {}),
  };
}
