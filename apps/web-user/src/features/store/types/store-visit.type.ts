/** 손님이 스토어·상품 화면에서 한 일(사장님 통계, 기획 I-119). 서버 StoreVisitKind와 같은 값 */
export type StoreVisitKind =
  | "STORE_VIEW"
  | "PRODUCT_VIEW"
  | "REQUEST_START"
  | "REQUEST_SENT"
  | "INQUIRY_KAKAO"
  | "INQUIRY_PHONE"
  | "INQUIRY_INSTAGRAM";

/** 어디서 왔는지. 서버 StoreVisitSource와 같은 값 */
export type StoreVisitSource =
  | "LINK"
  | "HOME"
  | "SEARCH"
  | "MAP"
  | "OUTSIDE_SEARCH"
  | "SAVED"
  | "OTHER";

export interface StoreVisitInput {
  kind: StoreVisitKind;
  /** 상품을 본 것이면 그 상품 */
  productId?: string;
  source?: StoreVisitSource;
}

export interface RecordStoreVisitRequest extends StoreVisitInput {
  /** 기기 임의 값(UUID) */
  visitorKey: string;
  /** 이 브라우저에서 사장님이 이 스토어를 관리한다(서버가 세지 않음) */
  ownDevice?: boolean;
}
