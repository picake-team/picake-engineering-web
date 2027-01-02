/**
 * 상품 API 타입 (백엔드 product DTO와 1:1 정합)
 * - 단일: ProductResponseDto
 * - 목록: GetSellerProductsRequestDto, ProductListResponseDto
 * - CRUD: CreateProductRequestDto, CreateProductResponseDto, UpdateProductRequestDto
 */

import type { ListResponseDto } from "@/apps/web-seller/common/types/api.dto";

export enum EnableStatus {
  ENABLE = "ENABLE",
  DISABLE = "DISABLE",
}

export enum ProductType {
  BASIC_CAKE = "BASIC_CAKE",
  CUSTOM_CAKE = "CUSTOM_CAKE",
}

/** 상품 카테고리(2026-11-15 다시 나눔, 서버와 같은 값). 묶음·이름은 constants/product.constant.ts PRODUCT_CATEGORY_GROUPS */
export enum ProductCategoryType {
  // 상황
  BIRTHDAY = "BIRTHDAY",
  COUPLE = "COUPLE",
  THANKS = "THANKS",
  BABY = "BABY",
  CONGRATS = "CONGRATS",
  WEDDING = "WEDDING",
  SEASON = "SEASON",
  // 디자인
  LETTERING = "LETTERING",
  DRAWING = "DRAWING",
  PHOTO = "PHOTO",
  CHARACTER = "CHARACTER",
  FLOWER = "FLOWER",
  NUMBER = "NUMBER", // 숫자(2026-11-29, 서버 #195)
  FRESH_FLOWER = "FRESH_FLOWER", // 생화(2026-11-29, 서버 #195)
  RIBBON = "RIBBON",
  FRUIT = "FRUIT",
  HEART = "HEART",
  TWO_TIER = "TWO_TIER",
  SIMPLE = "SIMPLE",
  // 서비스
  SAME_DAY_PICKUP = "SAME_DAY_PICKUP",
}

export enum CakeSizeDisplayName {
  DOSIRAK = "도시락",
  MINI = "미니",
  SIZE_1 = "1호",
  SIZE_2 = "2호",
  SIZE_3 = "3호",
}

export enum SortBy {
  LATEST = "latest",
  PRICE_ASC = "price_asc",
  PRICE_DESC = "price_desc",
  POPULAR = "popular",
  REVIEW_COUNT = "review_count",
  RATING_AVG = "rating_avg",
  DISTANCE = "distance",
}

/** 케이크 사이즈 옵션 (생성/수정 요청·응답 공용, id는 응답에서 필수) */
export interface CakeSizeOptionDto {
  id?: string;
  visible: EnableStatus;
  /** 사이즈. 2단이면 아래 케이크 */
  displayName: CakeSizeDisplayName;
  /** 2단이면 위 케이크. 없으면 1단 */
  topDisplayName?: CakeSizeDisplayName | null;
  /** 지름. 2단은 아래·위 사이즈로 알 수 있어 0 */
  lengthCm: number;
  price: number;
  description?: string;
  /** 몇 명이 먹는지(선택). 한 칸만 적으면 서버가 그 수로 맞춘다 */
  minPeople?: number | null;
  maxPeople?: number | null;
}

/** 추가 옵션 형식 (선택형·다중선택형·직접입력형·사진첨부형) */
export enum CustomOptionType {
  SINGLE_SELECT = "SINGLE_SELECT",
  MULTI_SELECT = "MULTI_SELECT",
  TEXT = "TEXT",
  IMAGE = "IMAGE",
}

/** 사이즈 하나의 추가금. sizeId는 그 상품 사이즈의 id */
export interface CustomOptionSizePriceDto {
  sizeId: string;
  price: number;
}

/** 추가 옵션의 옵션값 (선택형·다중선택형) */
export interface CustomOptionChoiceDto {
  id?: string;
  label: string;
  /** 추가금. 사이즈마다 다르면 서버가 그중 가장 낮은 금액으로 맞춘다 */
  price: number;
  /** 사이즈마다 다른 추가금. 없으면 모든 사이즈가 price */
  sizePrices?: CustomOptionSizePriceDto[];
  visible: EnableStatus;
}

/** 추가 옵션 (생성/수정 요청·응답 공용, id는 응답에서 필수) */
export interface CustomOptionDto {
  id?: string;
  type: CustomOptionType;
  name: string;
  required: boolean;
  visible: EnableStatus;
  choices?: CustomOptionChoiceDto[];
  /** 다중선택형 최대 선택 개수 (없으면 제한 없음) */
  maxSelect?: number;
  /** 직접입력형 최대 글자 수 */
  maxLength?: number;
  /** 직접입력형 입력 안내 문구 */
  placeholder?: string;
  /** 사진첨부형 최대 사진 수 */
  maxCount?: number;
}

/** 주문 받는 방법(기획 I-01 2026-11-19). 커스텀 케이크만 견적 받기를 고를 수 있다 */
export type ProductOrderMethod = "RESERVATION" | "QUOTE";

export interface CreateProductRequestDto {
  storeId: string;
  name: string;
  images: string[];
  originalPrice: number;
  salePrice: number;
  salesStatus: EnableStatus;
  visibilityStatus: EnableStatus;
  cakeSizeOptions: CakeSizeOptionDto[];
  customOptions?: CustomOptionDto[];
  productType: ProductType;
  /** 주문 받는 방법. 커스텀 케이크만 QUOTE */
  orderMethod?: ProductOrderMethod;
  productCategoryTypes?: ProductCategoryType[];
  searchTags?: string[];
  detailDescription?: string;
  /** 네이버에서 가져온 상품이면 네이버 예약 상품 ID (등록할 때 함께 연결) */
  naverBizItemId?: string;
  productNoticeFoodType: string;
  productNoticeProducer: string;
  productNoticeOrigin: string;
  productNoticeAddress: string;
  productNoticeManufactureDate: string;
  productNoticeExpirationDate: string;
  productNoticePackageCapacity: string;
  productNoticePackageQuantity: string;
  productNoticeIngredients: string;
  productNoticeCalories: string;
  productNoticeSafetyNotice: string;
  productNoticeGmoNotice: string;
  productNoticeImportNotice: string;
  productNoticeCustomerService: string;
}

export interface CreateProductResponseDto {
  id: string;
}

/** 상품 단일 응답 (목록·상세 동일, 백엔드 ProductResponseDto) */
export interface ProductResponseDto {
  id: string;
  storeId: string;
  name: string;
  images: string[];
  originalPrice: number;
  salePrice: number;
  salesStatus: EnableStatus;
  visibilityStatus: EnableStatus;
  /** 운영자가 가게 대신 만든 상품(기획 I-41, 숨김으로 저장됨). 옛 서버 응답에는 없다 */
  enteredByOperator?: boolean;
  cakeSizeOptions?: CakeSizeOptionDto[] | null;
  /** 추가 옵션 (판매자 상세 응답은 숨김 포함 전체, 목록 응답은 빈 배열) */
  customOptions: CustomOptionDto[];
  optionsVersion: number;
  productType: ProductType;
  /** 주문 받는 방법. 옛 서버 응답에는 없다(없으면 예약 받기) */
  orderMethod?: ProductOrderMethod;
  productCategoryTypes: ProductCategoryType[];
  searchTags: string[];
  detailDescription?: string | null;
  /** 연결한 네이버 예약 상품 ID */
  naverBizItemId?: string | null;
  /** 네이버 상품을 연결한 시각 */
  naverLinkedAt?: string | null;
  productNumber: string;
  productNoticeFoodType: string;
  productNoticeProducer: string;
  productNoticeOrigin: string;
  productNoticeAddress: string;
  productNoticeManufactureDate: string;
  productNoticeExpirationDate: string;
  productNoticePackageCapacity: string;
  productNoticePackageQuantity: string;
  productNoticeIngredients: string;
  productNoticeCalories: string;
  productNoticeSafetyNotice: string;
  productNoticeGmoNotice: string;
  productNoticeImportNotice: string;
  productNoticeCustomerService: string;
  likeCount: number;
  /** 최근 30일 조회 수(기획 I-119). 상품 목록 응답에만 있다 */
  recentViewCount?: number;
  isLiked?: boolean | null;
  averageRating: number;
  totalReviewCount: number;
  createdAt: Date;
  updatedAt: Date;
  storeName: string;
  storeLogoImageUrl?: string | null;
  pickupAddress: string;
  pickupRoadAddress: string;
  pickupDetailAddress?: string;
  pickupZonecode: string;
  pickupLatitude: number;
  pickupLongitude: number;
}

/** 판매자용 상품 목록 조회 요청 (백엔드 GetSellerProductsRequestDto) */
export interface GetSellerProductsRequestDto {
  page: number;
  limit: number;
  sortBy: SortBy;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  sizes?: CakeSizeDisplayName[];
  storeId?: string;
  productType?: ProductType;
  productCategoryTypes?: ProductCategoryType[];
  salesStatus?: EnableStatus;
  visibilityStatus?: EnableStatus;
  /** 거리순 정렬(sortBy=distance)일 때 필수 */
  latitude?: number;
  /** 거리순 정렬(sortBy=distance)일 때 필수 */
  longitude?: number;
}

export type ProductListResponseDto = ListResponseDto<ProductResponseDto>;

export interface UpdateProductRequestDto {
  name?: string;
  images?: string[];
  originalPrice?: number;
  salePrice?: number;
  salesStatus?: EnableStatus;
  visibilityStatus?: EnableStatus;
  cakeSizeOptions?: CakeSizeOptionDto[];
  customOptions?: CustomOptionDto[];
  productType?: ProductType;
  orderMethod?: ProductOrderMethod;
  productCategoryTypes?: ProductCategoryType[];
  searchTags?: string[];
  detailDescription?: string;
  productNoticeFoodType?: string;
  productNoticeProducer?: string;
  productNoticeOrigin?: string;
  productNoticeAddress?: string;
  productNoticeManufactureDate?: string;
  productNoticeExpirationDate?: string;
  productNoticePackageCapacity?: string;
  productNoticePackageQuantity?: string;
  productNoticeIngredients?: string;
  productNoticeCalories?: string;
  productNoticeSafetyNotice?: string;
  productNoticeGmoNotice?: string;
  productNoticeImportNotice?: string;
  productNoticeCustomerService?: string;
}
