/** 견적 요청(기획 I-46) — backend `/v1/consumer/quote-requests` 응답·요청 모양 */

export type QuoteCakeSize = "LUNCHBOX" | "MINI" | "NO1" | "NO2" | "NO3" | "LARGER";
export type QuoteCream = "FRESH_CREAM" | "BUTTER_CREAM" | "CREAM_CHEESE";
export type QuoteRequestEntry =
  | "HOME"
  | "SEARCH"
  | "MAP"
  | "STORE"
  | "MYPAGE"
  | "DESIGN"
  /** 상품 화면 "이 디자인으로 견적 받기"(견적 받기 상품, 기획 I-01) */
  | "PRODUCT"
  /** 챗GPT·클로드 같은 AI가 내용을 채워 준 주소(기획 I-110) */
  | "AI";

/** 사진에서 가져올 것(기획 I-112) */
export type QuotePhotoPart = "ALL" | "SHAPE" | "COLOR" | "DECORATION" | "LETTERING";

/** 참고 사진 한 장의 정보: 어느 디자인에서 왔는지(손님 사진은 null), 가져올 것 */
export interface QuotePhotoDetail {
  designId: string | null;
  parts: QuotePhotoPart[];
}
export type QuoteRequestStatus = "OPEN" | "CONNECTED" | "CLOSED";
export type QuoteRequestCloseReason = "EXPIRED" | "CONSUMER" | "ADMIN";
export type QuoteRequestListTab = "ONGOING" | "PAST";

/** 물어볼 가게: Picake 가게(storeId) 또는 지도의 입점 전 가게(kakaoPlaceId + 이름) */
export interface QuoteStoreInput {
  storeId?: string;
  kakaoPlaceId?: string;
  name?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  placeUrl?: string;
}

export interface CreateQuoteRequestBody {
  /** 보내기 번호(request-id.util). 응답을 놓치고 다시 보내도 요청이 두 건 생기지 않게 */
  clientRequestId?: string;
  pickupDate: string;
  pickupHourFrom?: number;
  pickupHourTo?: number;
  onlyDesignatedStores?: boolean;
  /** 보내기 화면의 "받는 가게에 이름·휴대폰 번호가 전달돼요" 안내를 보고 보냄(늘 true) */
  shareContact?: boolean;
  areaName?: string;
  areaSido?: string;
  /** 동네 전체 이름(예: 서울 양천구 신월동) — 같은 이름의 동이 여러 곳이라 운영자가 어디인지 알게 */
  areaFullName?: string;
  areaLatitude?: number;
  areaLongitude?: number;
  distanceKm?: number;
  wholeSido?: boolean;
  stores?: QuoteStoreInput[];
  description?: string;
  photoUrls?: string[];
  /** photoUrls와 같은 순서 */
  photoDetails?: QuotePhotoDetail[];
  /** 크기는 셋 중 꼭 하나: 정해 둔 칸 · 상품에 사장님이 적은 크기(cakeSizeOptions[].id) · 직접 적은 크기 */
  size?: QuoteCakeSize;
  productSizeId?: string;
  sizeText?: string;
  /** 크기·값을 볼 때의 상품 optionsVersion. 그 뒤 사장님이 고쳤으면 서버가 400으로 다시 확인하게 한다 */
  productOptionsVersion?: number;
  quantity: number;
  creams?: QuoteCream[];
  flavorNote?: string;
  /** 예산: 최소만 "N만원 이상", 최대만 "N만원까지", 둘 다 없으면 안 정함 */
  budgetMin?: number;
  budgetMax?: number;
  requestNote?: string;
  entry?: QuoteRequestEntry;
  /** 상품 화면에서 연 요청이면 그 상품(이 가게에만일 때만 서버가 받음) */
  productId?: string;
}

export interface CreateQuoteRequestResponse {
  id: string;
  pickupStartAt: string;
  deadlineAt: string;
}

/** 사람이 읽는 줄(서버가 만들어 줌) */
export interface QuoteRequestSummary {
  pickup: string;
  area: string;
  cake: string;
  budget: string;
  deadline: string;
}

export interface QuoteRequestListItem {
  id: string;
  status: QuoteRequestStatus;
  closeReason: QuoteRequestCloseReason | null;
  pickupDate: string;
  pickupHourFrom: number | null;
  pickupHourTo: number | null;
  pickupStartAt: string;
  deadlineAt: string;
  /** 정해 둔 칸의 크기(사장님이 적은 크기·직접 적은 크기면 null). 보여 줄 글은 summary.cake */
  size: QuoteCakeSize | null;
  quantity: number;
  thumbnailUrl: string | null;
  quoteCount: number;
  /** 아직 보지 않은 견적 수 */
  unseenQuoteCount: number;
  /** 가게를 골랐나(가게 연결) */
  chosen: boolean;
  summary: QuoteRequestSummary;
  createdAt: string;
}

export interface QuoteRequestStore {
  id: string;
  storeId: string | null;
  kakaoPlaceId: string | null;
  name: string;
  address: string | null;
  isPicakeStore: boolean;
}

export interface QuoteRequestDetail extends QuoteRequestListItem {
  description: string | null;
  photoUrls: string[];
  /** photoUrls와 같은 순서(옛 서버는 없음) */
  photoDetails?: QuotePhotoDetail[];
  creams: QuoteCream[];
  flavorNote: string | null;
  /** "다른 크기"에 직접 적은 글(옛 서버는 없음) */
  sizeText?: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  requestNote: string | null;
  onlyDesignatedStores: boolean;
  areaName: string | null;
  areaSido: string | null;
  distanceKm: number | null;
  stores: QuoteRequestStore[];
  closedAt: string | null;
}

export interface QuoteRequestListResponse {
  data: QuoteRequestListItem[];
  meta: {
    currentPage: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  counts: { ongoing: number; past: number };
}

/** 카카오 지역(동네) 검색 결과 */
export interface QuoteAreaOption {
  name: string;
  fullName: string;
  sido: string;
  latitude: number;
  longitude: number;
  /** 동 이름이 아니라 역·명소 이름으로 찾은 것이면 그 이름("성수역 2호선") — 고르는 목록에만 보인다 */
  near?: string;
}

/** 카카오 장소(입점 전 가게) 검색 결과 */
export interface QuotePlaceOption {
  kakaoPlaceId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  phone: string;
  placeUrl: string;
}

/** 가게 견적(기획 I-46 ②) — 서버 modules/quote-request/dto/quote.dto.ts와 같은 모양 */
export type QuoteSimilarity = "EXACT" | "SIMILAR" | "INSPIRED";
export type QuoteDeclineReason = "FULLY_BOOKED" | "NOT_OUR_STYLE" | "BUDGET" | "OTHER";
export type QuoteTargetState =
  | "OPEN"
  | "SENT"
  | "DECLINED"
  | "CHOSEN_ME"
  | "CHOSEN_OTHER"
  | "CLOSED"
  | "FULL";

/** 손님이 연락할 곳(선택, 기획 I-46 SC-19). 손님에게는 이 가게를 고른 뒤에만 온다(운영자 결정 11-13) */
export type QuoteContactType = "KAKAO" | "INSTAGRAM" | "NAVER" | "PHONE";

export interface QuoteContact {
  type: QuoteContactType;
  label: string;
  value: string;
  /** 누르면 열 주소(전화는 tel:) */
  href: string;
}

export interface Quote {
  id: string;
  targetId: string;
  storeName: string;
  storeId: string | null;
  isPicakeStore: boolean;
  logoImageUrl: string | null;
  unitPrice: number;
  quantity: number;
  total: number;
  priceMayVary: boolean;
  similarity: QuoteSimilarity;
  similarityLabel: string;
  similarityDetail: string;
  memo: string | null;
  photoUrls: string[];
  /** 손님이 연락할 곳(옛 서버는 늘 빈 목록) */
  contacts?: QuoteContact[];
  edited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConsumerQuote extends Quote {
  unseen: boolean;
  chosen: boolean;
  canChoose: boolean;
  /** 지금 예약을 받지 않는 가게(정지·탈퇴)의 견적(옛 서버는 없음) */
  storeNotOrderable?: boolean;
  threadId: string | null;
}

export interface ConsumerQuoteSection {
  quotes: ConsumerQuote[];
  /** 어려워요로 답한 가게(이유는 손님에게 보이지 않음, SC-19 3) */
  declined: { targetId: string; storeName: string }[];
  askedCount: number;
  chosenTargetId: string | null;
  chosenAt: string | null;
  rechooseUntil: string | null;
  /** 고른 입점 가게 견적으로 예약할 수 있는지(기획 I-01, 옛 서버는 없음) */
  canReserve?: boolean;
  /** 고른 견적으로 만든 살아 있는 예약(주문) ID */
  reservationOrderId?: string | null;
}

/** 견적으로 예약하기(기획 I-01) */
export interface ReserveQuoteBody {
  /** 예약 창에서 본 견적(다른 기기에서 다시 골라 달라졌으면 서버가 막는다 — 금액이 같으면 합계로는 모른다) */
  quoteId?: string;
  pickupDate: string;
  reservationContactName?: string;
  reservationPhone?: string;
  /** 예약 창에서 본 합계(그사이 사장님이 견적을 고치면 서버가 다시 확인하게 함) */
  expectedTotal?: number;
}

export interface ChooseQuoteResponse {
  requestId: string;
  targetId: string;
  threadId: string | null;
}

/** 견적 링크(SC-19, 가입 없이) */
export interface QuoteLinkView {
  requestId: string;
  targetId: string;
  storeName: string;
  pickup: string;
  cake: string;
  /** 요청서의 크기. text는 손님이 직접 적은 글(옛 서버는 없음) */
  size?: { label: string; price: number | null; text: string | null };
  budget: string;
  area: string | null;
  deadline: string;
  deadlineAt: string;
  quantity: number;
  description: string | null;
  requestNote: string | null;
  photoUrls: string[];
  /** photoUrls와 같은 순서(옛 서버는 없음) */
  photoDetails?: QuotePhotoDetail[];
  /** 끝난 요청이라 손님이 쓴 내용·사진을 서버가 보내지 않음(옛 서버는 없음) */
  contentHidden?: boolean;
  state: QuoteTargetState;
  canEdit: boolean;
  quote: Quote | null;
  declineReason: QuoteDeclineReason | null;
  showEntryGuide: boolean;
  threadId: string | null;
  chatOpen: boolean;
  /** 손님 이름·휴대폰(보낼 때 안내를 본 요청에만, 손님 글과 같은 기간: 고르지 않은 가게는 요청이 끝날 때까지, 고른 가게는 픽업 다음 날까지) */
  customer?: { name: string; phone: string } | null;
  chatOpenUntil: string | null;
  /** 연락할 곳 미리 채움(보낸 견적이 있으면 그것) */
  prefillContacts?: QuoteContact[];
}

export interface QuoteInputBody {
  unitPrice: number;
  priceMayVary?: boolean;
  similarity: QuoteSimilarity;
  memo?: string;
  photoUrls?: string[];
  /** 손님이 연락할 곳(빈 목록이면 지움) */
  contacts?: { type: QuoteContactType; value: string }[];
}
