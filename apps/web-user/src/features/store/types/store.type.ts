import type { ProductCategoryType } from "@/apps/web-user/features/product/types/product.type";

/** 환불·취소 규정 한 줄 */
export interface RefundRuleItem {
  /** 픽업 N일 전 (0=픽업 당일) */
  daysBeforePickup: number;
  /** 해당 시점의 환불·취소 조건 */
  refundDescription: string;
}

/** 환불·취소 규정 (Store, Product 상세, Order 상세 응답에 포함) */
export interface RefundCancellationPolicy {
  rules: RefundRuleItem[];
}

/**
 * 화면에 보일 환불·취소 규정 줄. 내용을 적지 않은 줄은 뺀다
 * (새 가게 기본값이 "픽업 당일 · 빈칸" 한 줄이라 그대로 그리면 빈 줄이 보인다)
 */
export function visibleRefundRules(policy?: RefundCancellationPolicy | null): RefundRuleItem[] {
  return (policy?.rules ?? []).filter((rule) => (rule.refundDescription ?? "").trim() !== "");
}

/** "픽업 당일" / "픽업 N일 전" 라벨 */
export function formatRefundRulePeriodLabel(daysBeforePickup: number): string {
  return daysBeforePickup === 0 ? "픽업 당일" : `픽업 ${daysBeforePickup}일 전`;
}

/** 영업 캘린더 (백엔드 StoreBusinessCalendarDto와 동일) */
export interface StoreBusinessDayOverride {
  date: string;
  isOpen: boolean;
  openTime?: string;
  closeTime?: string;
}

export interface StoreBusinessCalendar {
  weeklyClosedWeekdays: number[];
  standardOpenTime: string;
  standardCloseTime: string;
  dayOverrides: StoreBusinessDayOverride[];
}

export interface StoreListResponse {
  data: StoreInfo[];
  meta: {
    currentPage: number;
    hasNext: boolean;
    totalItems: number;
  };
}

/** 스토어 목록 필터 */
export interface StoreListFilter {
  /** 케이크 사이즈 표시명: 도시락, 미니, 1호, 2호, 3호 */
  sizes?: string[];
  minPrice?: number;
  maxPrice?: number;
  productCategoryTypes?: ProductCategoryType[];
}

/** 스토어 목록 픽업 일·구간 필터(백엔드 GetStoresRequestDto와 동일) */
export type StoreListPickupFilterPeriod = "morning" | "afternoon" | "fullday";

/** 스토어 목록 조회 API 요청 파라미터 */
export interface StoreListParams extends StoreListFilter {
  page: number;
  limit: number;
  search?: string;
  sortBy?: string;
  /** YYYY-MM-DD, period와 함께 전달 */
  pickupFilterDate?: string;
  pickupFilterPeriod?: StoreListPickupFilterPeriod;
  /** 거리순(sortBy=distance)일 때만: 기준점 위도·경도 */
  latitude?: number;
  longitude?: number;
  /** 동네 거르기(GET /store/regions 값을 조합, buildRegionsParam) */
  regions?: string;
}

export interface StoreProductRepresentativeImage {
  productId: string;
  imageUrl: string;
}

/** 가게 상세의 판매자 정보 칸(서버 `toStoreSellerInfo`). 사업자등록번호는 숫자 10자리 */
export interface StoreSellerInfo {
  businessName: string;
  representativeName: string;
  address: string;
  phoneNumber: string | null;
  businessNo: string;
}

export interface StoreInfo {
  id: string;
  userId: string;
  logoImageUrl?: string;
  name: string;
  description?: string;
  phoneNumber?: string;
  /** 카카오톡 채널 ID(예: "_xeaCon"). 비어 있으면 "" */
  kakaoChannelId?: string | null;
  /** 인스타그램 ID(@ 없이). 비어 있으면 "" */
  instagramId?: string | null;
  /**
   * 사장님이 고른 "손님에게 보이기"(기획 I-01). 카톡·인스타·전화는 꺼 두면 서버가 값을 빼고 보낸다.
   * 채팅은 false면 가게·상품 화면 문의 창에서 뺀다(주문 화면은 늘 보임). 옛 응답에는 없다(없으면 켜짐)
   */
  chatInquiryVisible?: boolean;
  /**
   * 판매자 정보 칸(전자상거래법 제20조 제2항, hq 법무 LG-01). 가게 상세에만 온다(목록에는 없음).
   * 전화는 문의 창의 phoneNumber와 달리 "손님에게 보이기"를 꺼도 온다. 심사용 가게·예시 스토어는 null
   */
  sellerInfo?: StoreSellerInfo | null;
  isLiked: boolean | null;
  // 사업자 정보 원본(사업자등록번호·대표자·개업일 등)은 서버가 손님에게 보내지 않는다(2026-12-21, 개인정보 최소 제공).
  // 손님에게 보이는 판매자 정보는 위 sellerInfo(가게 상세만)
  // 주소/위치 정보
  address: string;
  roadAddress: string;
  detailAddress: string;
  zonecode: string;
  latitude: number;
  longitude: number;
  // 시스템 필드
  likeCount: number;
  // 후기 통계
  averageRating: number; // 해당 스토어의 모든 상품 후기들의 평균 별점
  totalReviewCount: number; // 해당 스토어의 모든 상품 후기 개수
  // 상품 대표이미지 (상품당 1장)
  productRepresentativeImages: StoreProductRepresentativeImage[];
  // 상품 중 최소 금액 (노출·판매중인 상품만, 없으면 null)
  minProductPrice: number | null;
  /** 영업 캘린더 (스토어 목록·상세 API) */
  businessCalendar?: StoreBusinessCalendar;
  /** 환불·취소 규정(상세 API, 견적 예약 창에서 씀) */
  refundCancellationPolicy?: RefundCancellationPolicy;
  createdAt: Date;
  updatedAt: Date;
}
