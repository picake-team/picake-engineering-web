/**
 * PostHog 커스텀 이벤트 텍소노미 타입 정의
 * 이벤트명·속성은 기획팀 데이터 이벤트 텍소노미 문서를 그대로 반영합니다.
 * 도메인이 추가될 때마다 이 맵에 이벤트를 추가합니다. (현재: 주문과정, 로그인/회원가입, 마이페이지, 홈/검색, 지도, 견적 요청 도메인)
 *
 * 모든 이벤트에 붙는 속성(posthog.config): app, environment, surface(app = 손님 앱 웹뷰, web = 브라우저).
 * request_ai_tool만 서버가 보낸다(app = "ai", surface 없음, features/ai/utils/record-tool-call.util)
 *
 * 예외:
 * - fail_reservation_timeout(입금 시간 초과 자동취소)은 텍소노미 문서에 있지만 보내는 곳이 없습니다.
 *   자동취소는 서버 예약 작업이 하는데 서버에는 PostHog가 없고, 프런트엔드에서는 신뢰성 있게 잴 수 없어
 *   이 맵에서 뺐습니다(2026-12-22 확인, 필요하면 주문 기록으로 셉니다).
 */

/** 홈 위 탭 이름(기록용) */
export type HomeTabName = "home" | "basic" | "custom" | "same_day_pickup" | "design";
/** 카테고리를 들고 검색에 들어온 곳(기록용) */
export type CategoryEntryPoint = "home_icon" | "home_occasion" | "other";
/** 동네 창을 연 곳(기록용) */
/** 동네를 바꾼 곳: home(홈 검색창 안 동네 버튼·홈 목록 "전체 지역 보기")·search(검색 머리줄·검색 목록)·home_region(홈 "어느 동네" 칸, 2026-11-30) */
export type RegionEntryPoint = "home" | "search" | "home_region";

/**
 * 상품 상세로 온 곳. 목록·카드는 주소에 `?entry_point=`를 붙여 보내고(product-entry-point.util), 사장님이 보낸 링크
 * (`?from=link`)는 link, 표시가 없으면 direct(주소로 바로·검색 사이트). 2027-01-02 전에는 표시가 없는 것을 모두 home으로
 * 세서, 그 전 home에는 가게 화면·찜·최근 본 상품·채팅·링크로 온 것이 섞여 있다
 */
export type ProductEntryPoint =
  | "home"
  | "search"
  | "category"
  | "map"
  | "store"
  | "saved"
  | "recent"
  | "chat"
  | "link"
  /** 챗GPT·클로드 같은 AI가 준 주소(기획 I-110) */
  | "ai"
  | "direct";

/** 상품 상세 탭 메뉴 */
export type ProductTabName = "detail" | "size_taste" | "review" | "info";

/** 예약 완료 화면에서 선택한 버튼 */
export type ReservationCompleteAction = "reservation" | "home";

/**
 * 로그인/회원가입 진입을 유발한 지점.
 * `session_expired` 는 사용자가 누른 게 아니라 401 등으로 로그인이 요구된 경우다.
 */
export type LoginEntryPoint =
  | "reservation_button"
  | "save_menu"
  | "mypage"
  | "like_button"
  | "session_expired"
  | "quote_request"
  | "chat"
  | "ai_connect";

/** 소셜 로그인 제공자 */
export type OAuthProvider = "kakao" | "naver" | "google" | "apple";
/** 가입한 번호를 어디서 받았나 — kakao·naver: 그 서비스가 준 번호로 문자 인증 없이(기획 I-59), sms: 문자 인증 */
export type SignupPhoneSource = "kakao" | "naver" | "sms";
/** 약관 동의를 어디서 받았나 — kakao: 카카오 로그인 화면(간편가입), screen: 가입 화면 체크 */
export type SignupTermsSource = "kakao" | "screen";

/** 기존 계정과 중복으로 판단된 기준 */
export type DuplicateAccountType = "social" | "phone_number";

/**
 * 소셜 로그인 인증 실패 사유.
 * bounced: 로그인 화면으로 넘어간 뒤 처리 화면에 돌아오지 못하고 사이트가 다시 열림 —
 * ChatGPT 아이폰 앱 안 브라우저처럼 다른 사이트로 넘어가면 창이 닫히는 곳(2026-12-22, `login-bounce.util`)
 */
export type SocialAuthFailReason = "cancel" | "network_error" | "auth_error" | "bounced";

/** 로그인이 튕긴 브라우저에서 고른 길 — open: "Safari로 열기", copy: "주소 복사" */
export type LoginBrowserAction = "open" | "copy";
/**
 * "Safari로 열기"가 안 된 까닭 — not_opened: 1.5초 안에 화면이 그대로(주소 복사로 대신),
 * came_back: 앱 안 브라우저가 닫혔다가 2분 안에 사이트가 다시 열림(Safari가 열리지 않은 것으로 본다)
 */
export type LoginBrowserFailReason = "not_opened" | "came_back";

/** 휴대폰 번호 인증 실패 사유 */
export type PhoneVerificationFailReason = "invalid_code" | "expired_code" | "duplicate_number";

/** 마이페이지 상단 예약 상태 카드 상태 */
export type ReservationCardStatus = "pending_payment" | "confirmed";

/** 예약 상세 진입 경로 */
export type ReservationDetailEntryPoint =
  | "mypage_card"
  | "reservation_list"
  | "payment_alarm"
  | "reservation_complete";

/** 채팅 입구(기획 I-11): 가게 문의 창(가게 상세) / 가게 문의 창(예약에서 열어 주문 카드가 붙음) / MY 바로가기 */
export type ChatEntryPoint = "store_inquiry" | "product_inquiry" | "order_inquiry" | "mypage";

/** 간편 입금 결제 수단 */
export type EasyPaymentMethod = "toss" | "kakao";

/** 예약취소 시점의 환불 가능 상태 */
export type RefundStatus = "before_payment" | "available" | "non-available";

/** 예약 변경 종류 */
export type ReservationChangeType = "pickup_date" | "product_option";

/** 내 예약 화면 탭 */
export type ReservationTabName = "upcoming" | "past";

/** 지난 예약 상태 필터 */
export type ReservationFilterName = "all" | "pickup_waiting" | "pickup_complete" | "cancelled";

/** 지도 재검색을 유발한 원인 */
export type MapAreaSearchTrigger = "drag" | "zoom" | "current_location";

/** 견적 요청서로 들어온 곳(서버 QuoteRequest.entry를 소문자로, 주소로 바로 열면 direct) */
export type QuoteEntryPoint =
  | "home"
  | "search"
  | "map"
  | "store"
  | "mypage"
  | "design"
  | "product"
  /** 챗GPT·클로드 같은 AI가 내용을 채워 준 주소(기획 I-110) */
  | "ai"
  | "direct";

/** 케이크 디자인 모음(I-112)을 본 곳 */
export type DesignEntryPoint = "home" | "search" | "saved" | "similar" | "direct";

/** 견적 요청서 단계(이 가게에만 물어보면 where·stores 없이 4단계) */
export type QuoteStepName = "when" | "where" | "stores" | "cake" | "size_budget" | "confirm";

/** 견적 요청을 보내지 못한 이유 */
export type QuoteRequestFailReason = "pickup_time" | "api_error";

/**
 * 어느 가게·상품에 묻는 견적인지(2027-01-02). store_ids는 입점 가게 번호만 쉼표로(입점 전 가게는 빼고),
 * product_id는 상품 화면에서 "이 가게에만" 물을 때. 가게 이름·동네·적은 글은 보내지 않는다
 */
export interface QuoteTargetProps {
  store_ids?: string;
  product_id?: string;
}

/**
 * 예약을 보내지 못한 이유 — option_changed: 고르는 사이 사장님이 옵션을 바꿈(409), photo_upload: 사진을 올리지 못함,
 * api_error: 그 밖에 서버가 받지 않음·응답 없음
 */
export type ReservationFailReason = "option_changed" | "photo_upload" | "api_error";

/** 견적을 보낸 가게: picake = 입점 가게, unentered = 입점 전 가게(견적 링크·운영자 대신 적기) */
export type QuoteStoreType = "picake" | "unentered";

/** 견적 링크(사장님 쪽)에서 본 이 가게 상태 */
export type QuoteLinkState =
  | "OPEN"
  | "SENT"
  | "DECLINED"
  | "CHOSEN_ME"
  | "CHOSEN_OTHER"
  | "CLOSED"
  | "FULL";

export interface AnalyticsEventMap {
  // ── 주문과정 ──
  /** 상품 상세 페이지 노출 (일반/주문제작 분기) */
  view_product_detail: { product_id: string; store_id: string; entry_point: ProductEntryPoint };
  /** 탭 클릭 → 해당 섹션으로 전환 */
  engage_product_tab_menu: { tab_name: ProductTabName };
  /** 상품 '예약하기' 버튼 클릭 */
  engage_reservation: { product_id: string; store_id: string };
  /** 상품옵션선택 화면에서 머무른 시간, 상품옵션선택 > '선택완료' 버튼 클릭 시 */
  request_option_complete: { duration_ms: number; product_id: string };
  /** 주문 확인 화면 view 이벤트 */
  view_order_confirm: never;
  /** 옵션변경 버튼 클릭 시 */
  engage_edit_option: never;
  /** 상품추가 버튼 클릭 시 */
  engage_add_product: never;
  /** 예약 요청에 포함된 상품 개수, 예약하기 버튼 클릭 시 */
  request_reservation: { product_count: number; product_id: string; store_id?: string };
  /** 생성된 예약 건의 고유 식별자, 예약완료(서버) */
  success_reservation: { reservation_id: string; product_id: string; store_id?: string };
  /** 예약하기를 눌렀지만 예약이 만들어지지 않음(2027-01-02) */
  fail_reservation: { product_id: string; store_id?: string; fail_reason: ReservationFailReason };
  /** 예약완료 후 결과화면 */
  view_reservation_confirm: { reservation_id: string };
  /** 스토어 상세화면 */
  view_store_detail: { store_id: string };
  /** 삭제하려는 상품 고유 식별자, 주문 확인 화면 > 상품 삭제 버튼 클릭 */
  engage_delete_product: { product_id: string };
  /** 예약 완료 화면 > 예약 내역 보기 또는 홈으로 가기 버튼 클릭 */
  engage_reservation_complete_action: {
    reservation_id: string;
    action: ReservationCompleteAction;
  };

  // ── 로그인/회원가입 ──
  /** 로그인/회원가입 진입 화면 노출 (entry_point의 트리거 지점에서 진입) */
  view_login_entry: { entry_point: LoginEntryPoint };
  /** 소셜 로그인/가입 버튼 클릭 → 외부 인증 화면 전환 */
  engage_social_select: { provider: OAuthProvider };
  /** 소셜 서비스 인증 완료 후 서버로 로그인/가입 요청 발생 */
  request_social_auth: { provider: OAuthProvider };
  /** 기존 회원 로그인 완료 (인증 단계 없이 즉시 완료) */
  success_login: { provider: OAuthProvider; user_id: string };
  /**
   * "이미 가입한 계정이 있어요" 화면 노출 (신규가입 시도했으나 기존 회원인 경우)
   * existing_user_id는 백엔드 409 응답에 포함되지 않아 현재 전송하지 않음
   */
  view_duplicate_account: { provider: OAuthProvider; duplicate_type: DuplicateAccountType };
  /** 휴대폰 번호 인증 화면 노출 (소셜 회원가입 시에만 거치는 단계) */
  view_phone_verification: {
    provider: OAuthProvider;
    /** 카카오가 번호를 줘서 "이 번호로 가입"을 보여 줬나(카카오만) */
    kakao_phone_offered?: boolean;
    /** 네이버가 번호를 줘서 "이 번호로 가입"을 보여 줬나(네이버만) */
    naver_phone_offered?: boolean;
  };
  /** 인증번호 요청 발송 (인증번호 받기 버튼 클릭) */
  request_phone_verification: { provider: OAuthProvider };
  /** 휴대폰 번호 인증 성공 */
  success_phone_verification: { provider: OAuthProvider };
  /** 휴대폰 번호 인증 실패 */
  fail_phone_verification: { fail_reason: PhoneVerificationFailReason };
  /** 약관 동의 완료 → 서버로 회원가입 요청 발생 */
  request_signup: {
    provider: OAuthProvider;
    phone_source: SignupPhoneSource;
    terms_source: SignupTermsSource;
  };
  /** 신규 회원가입 완료 */
  success_signup: {
    provider: OAuthProvider;
    user_id: string;
    phone_source: SignupPhoneSource;
    terms_source: SignupTermsSource;
  };
  /** 소셜 로그인 인증 실패 */
  fail_social_auth: { provider: OAuthProvider; fail_reason: SocialAuthFailReason };
  /** 로그인이 튕긴 뒤 뜬 창에서 "Safari로 열기"·"주소 복사"를 누름(provider는 튕긴 로그인) */
  engage_login_browser: { provider: OAuthProvider; action: LoginBrowserAction };
  /** "Safari로 열기"가 안 됨 */
  fail_login_browser: { provider: OAuthProvider; fail_reason: LoginBrowserFailReason };
  /** 중복가입 안내 화면 > 로그인 버튼 클릭 */
  engage_duplicate_login: { provider: OAuthProvider };

  // ── 마이페이지 ──
  /** 마이페이지 메인 화면 노출 */
  view_mypage: never;
  /** 마이페이지 상단 예약 상태 카드 노출 */
  view_mypage_reservation_card: { card_status: ReservationCardStatus; reservation_id: string };
  /** "내 예약" 메뉴 진입 - 전체 예약 목록 화면 노출 */
  view_reservation_list: never;
  /** 예약 상세 페이지 노출 (카드 선택 또는 목록에서 진입) */
  view_reservation_detail: {
    reservation_id: string;
    status: string;
    entry_point: ReservationDetailEntryPoint;
  };
  /** "간편 입금하기" 버튼 클릭 */
  engage_easy_payment: { reservation_id: string };
  /** 간편 입금하기 바텀시트 노출 */
  view_easy_payment_option: { reservation_id: string };
  /** 간편 입금하기 > 토스/카카오페이 선택 */
  engage_easy_payment_option: { reservation_id: string; payment_method: EasyPaymentMethod };
  /** 입금 대기 중인 예약이 있어요 팝업 알림 노출 */
  view_payment_alarm: { reservation_id: string };
  /** "입금 완료했어요" 버튼 클릭 */
  engage_payment_complete: { reservation_id: string };
  /** "입금정보확인" 바텀시트 노출 */
  view_payment_info_confirm: { reservation_id: string };
  /** 입금완료 확인 (입금대기 → 입금완료 상태 전환) */
  success_payment_complete: { reservation_id: string };
  /** 예약상세 > 예약취소 버튼 클릭 */
  engage_cancel_reservation: { reservation_id: string };
  /**
   * 구매자에 의한 예약취소 요청 (예약취소 페이지 > 예약취소 버튼 / 예약취소요청 버튼)
   * refund_status의 non-available은 현재 코드상 도달 경로가 없음 (취소 가능 상태에서만 버튼 노출)
   */
  request_cancel_reservation: {
    reservation_id: string;
    cancel_reason: string;
    status: string;
    refund_status: RefundStatus;
  };
  /** 예약취소 완료 (구매자 취소) */
  success_cancel_reservation: { reservation_id: string };
  /** 내 후기 페이지 */
  view_review_list: never;
  /** 내 후기 > 작성후기선택 페이지 */
  view_review_option_list: never;
  /** 후기 작성 버튼 클릭(내 리뷰 / 내 예약 진입지점 2개) → 후기 작성 화면 전환 */
  engage_review_write: { reservation_id: string };
  /** 후기 작성 완료 */
  success_review_submit: { reservation_id: string };
  /** 내 예약 화면 > 픽업예정/지난예약 탭 클릭 */
  engage_reservation_tab: { tab_name: ReservationTabName };
  /** 내 예약 > 지난예약 화면에서 예약 상태 필터 클릭 */
  engage_reservation_filter: { filter_name: ReservationFilterName };
  /** 예약 상세에서 픽업 날짜 또는 상품 옵션 변경 요청 */
  request_change_reservation: { reservation_id: string; change_type: ReservationChangeType };
  /** 픽업 날짜 또는 상품 옵션 변경 완료 */
  success_change_reservation: { reservation_id: string; change_type: ReservationChangeType };
  /** 예약 취소 과정에서 환불 계좌정보 입력 후 확인 버튼 클릭 */
  request_refund_info: { reservation_id: string };
  /** 환불 계좌정보 등록 완료 */
  success_refund_info: { reservation_id: string };

  // ── 홈/검색 ──
  /** 홈 화면 노출 */
  view_home: never;
  /** 홈 위 탭을 누름(2026-11-28 결정 25번). tab_name: home·basic·custom·same_day_pickup·design */
  engage_home_tab: { tab_name: HomeTabName };
  /** 홈 배너를 누름. position은 0부터(보이는 순서) */
  engage_home_banner: { banner_id: string; position: number };
  /**
   * 카테고리 상세 화면 노출: 카테고리를 들고 검색 화면에 들어올 때(홈 카테고리·어떤 날, 디자인 해시태그 등).
   * category_name은 화면 이름(11-15 묶음: 상황 생일·연인·기념일·부모님·감사·백일·돌·축하·결혼·프로포즈·시즌 /
   * 디자인 레터링·드로잉·사진·캐릭터·꽃·숫자·생화·리본·과일·하트·2단·심플 / 당일픽업, 홈 크기 칸은 도시락·미니).
   * entry_point(2026-11-28 결정 25번): home_icon(홈 아이콘 15칸)·home_occasion(홈 어떤 날)·other(디자인 해시태그 등)
   */
  view_category_detail: { category_name: string; entry_point: CategoryEntryPoint };
  /** 검색창 클릭 */
  engage_search_bar: never;
  /** 검색 화면(입력 전) 노출 */
  view_search: never;
  /** 검색어 입력 후 검색 실행 (검색 버튼 클릭 또는 엔터) */
  request_search: { keyword: string };
  /**
   * 검색 입력 아래에서 말을 골라 검색(2026-11-16): 최근 검색어 칩·추천 검색어 칩·자동완성 줄,
   * 12-13부터 검색 화면 "요즘 뜨는 검색어" 순위(trend).
   * 이어서 request_search(검색 화면)·request_map_search(지도 검색)도 나간다
   */
  engage_search_suggestion: {
    keyword: string;
    source: "recent" | "recommended" | "suggestion" | "trend";
    page: "search" | "map";
  };
  /** 검색한 말이 가게 이름일 때 상품 결과 위에 보이는 가게를 누름(2027-01-02) */
  engage_search_store: {
    store_id: string;
    keyword: string;
    /** result: 검색 결과 맨 위, suggestion: 치는 중 자동완성 */
    source: "result" | "suggestion";
    page: "search" | "map";
  };
  /** 홈 "새로 들어온 가게"를 누름(2027-01-02). 사진을 눌러 상품으로 가면 product_id도 */
  engage_home_new_store: { store_id: string; product_id?: string };
  /** 홈 검색창 아래 "요즘 뜨는" 띠를 눌러 검색 화면 순위로(2026-12-13). 누를 때 보이던 말·순위 */
  engage_home_trend: { keyword: string; rank: number };
  /** 최근 검색어 지우기(칩의 × 하나 또는 "전체 삭제") */
  engage_recent_search_delete: { scope: "one" | "all" };
  /** 검색 결과 화면 노출 (결과 0건 이상) */
  view_search_result: { keyword: string; result_count: number };
  /** 필터 아이콘 클릭 → 정렬&필터 바텀시트 전환 (홈/검색) */
  engage_filter: never;
  /**
   * 홈/검색 필터 적용시 (지도 필터 적용은 success_map_filter_apply로 분리)
   * 정렬 기준 선택, 사이즈 필터, 최소/최대 가격, 타입 필터, 적용 후 결과 개수
   */
  success_filter_apply: {
    sort_type?: string;
    size_filter?: string;
    price_min?: number;
    price_max?: number;
    type_filter?: string;
    result_count: number;
  };
  /** 동네 버튼 클릭 → 지역설정 화면 전환. entry_point: home(홈 검색창 안)·search(검색 머리줄) */
  engage_location_setting: { entry_point: RegionEntryPoint };
  /** 지역설정 변경 완료 (지역 선택 후 적용, "전체 지역"이면 selected_regions "전체 지역"·region_count 0). 홈 "어느 동네" 칸을 누르면 entry_point home_region */
  success_location_change: {
    selected_regions: string;
    region_count: number;
    entry_point: RegionEntryPoint;
  };

  // ── 지도 ──
  /** 지도 화면 노출 */
  view_map: never;
  /** 목록 뷰 노출 */
  view_map_list: never;
  /** 지도 상 스토어 핀 클릭 → 하단 스토어 정보 노출 (스토어 없을 때는 'none') */
  engage_store_pin: { store_id: string };
  /** 검색창 클릭 → 검색 화면 전환 */
  engage_map_search_bar: never;
  /** 검색어 입력 후 검색 실행 */
  request_map_search: { keyword: string };
  /** 검색 결과 화면 노출 (0건 포함) */
  view_map_search_result: { keyword: string; result_count: number };
  /** 픽업 날짜 선택 영역 클릭 → 날짜/시간 선택 바텀시트 전환 */
  engage_date_picker_open: never;
  /** 픽업 날짜·시간 선택 완료 (기본값: 오늘) */
  success_pickup_date_select: { selected_date: string; selected_time_slot: string };
  /** 필터 아이콘 클릭 → 정렬&필터 바텀시트 전환 (지도) */
  engage_map_filter_open: never;
  /** 현재 위치 버튼 클릭 */
  engage_current_location: never;
  /** 지도 이동 또는 현재 위치 설정 후 해당 영역의 스토어 검색 완료 */
  success_map_area_search: { trigger_type: MapAreaSearchTrigger; result_count: number };
  /**
   * 지도 필터 적용 완료 (홈/검색의 success_filter_apply와 별개 — 지도는 정렬(sort_type) 개념이 없음)
   * 사이즈 필터, 최소/최대 가격, 타입 필터, 적용 후 결과 개수
   */
  success_map_filter_apply: {
    size_filter?: string;
    price_min?: number;
    price_max?: number;
    type_filter?: string;
    result_count: number;
  };

  // ── 견적 요청(I-46) ──
  /** 견적 요청서의 한 단계가 보임(단계별 이탈: step_number 1 → total_steps → success_quote_request) */
  view_quote_step: QuoteTargetProps & {
    step_name: QuoteStepName;
    step_number: number;
    total_steps: number;
    entry_point: QuoteEntryPoint;
    only_store: boolean;
  };
  /** 확인 단계에서 '견적 요청 보내기'를 누름(로그인한 상태, 사진 올리기 전) */
  request_quote_request: QuoteTargetProps & {
    entry_point: QuoteEntryPoint;
    only_store: boolean;
    photo_count: number;
    store_count: number;
    /** 디자인 모음에서 고른 사진 수 */
    design_photo_count: number;
    /** 사진 보고 채운 설명을 그대로 보냈으면 1, 아니면 0(11-14부터 채우는 칸은 설명 하나) */
    auto_filled_count: number;
  };
  /** 견적 요청이 만들어짐(서버 응답) */
  success_quote_request: QuoteTargetProps & {
    quote_request_id: string;
    entry_point: QuoteEntryPoint;
  };
  /** 견적 요청을 보내지 못함(pickup_time = 그새 3시간 안이 됨, api_error = 사진 올리기·서버 오류) */
  fail_quote_request: QuoteTargetProps & {
    entry_point: QuoteEntryPoint;
    fail_reason: QuoteRequestFailReason;
  };

  // ── 저장(♥) ──
  /** 상품 ♥를 누름(로그인한 상태, 2027-01-02). liked = 누른 뒤 상태. 가게는 view_product_detail로 안다 */
  engage_product_like: { product_id: string; liked: boolean };
  /** 가게 ♥를 누름(로그인한 상태, 2027-01-02) */
  engage_store_like: { store_id: string; liked: boolean };

  // ── 케이크 디자인 모음(I-112) ──
  /** 홈 매거진 칸이 화면에 보임(한 번) */
  view_design_magazine: never;
  /** 디자인 상세를 봄 */
  view_design_detail: { design_id: string; entry_point: DesignEntryPoint };
  /** 검색 결과 디자인 탭을 봄. category는 고른 카테고리 값(여럿이면 쉼표로, 예: "BIRTHDAY,LETTERING") */
  view_design_list: { category: string | null; result_count: number };
  /** 디자인 ♥ */
  engage_design_like: { design_id: string; liked: boolean };
  /** "이 디자인으로 견적 받기"(상세·매거진 카드) */
  request_design_quote: {
    design_id: string;
    entry_point: DesignEntryPoint;
    /** 상세 "무엇을 가져갈까요?"에서 고른 것(ALL 또는 SHAPE,COLOR…, 매거진 카드는 없음) */
    parts?: string;
  };
  /** 요청서에서 디자인 모음 사진을 넣음 */
  engage_quote_design_pick: { count: number };
  /** 손님 사진을 AI가 읽어 칸을 채움 */
  success_quote_photo_read: never;
  /** 손님 사진을 읽지 못함(unreadable = 케이크가 아님·못 읽음, limit = 하루 횟수, error = 분당 제한·서버 오류) */
  fail_quote_photo_read: { reason: "unreadable" | "limit" | "error" };
  /** 사진 읽기 끄기·켜기 */
  engage_quote_photo_read_toggle: { off: boolean };

  // ── 견적 ②(I-46): 손님이 견적을 보고 고름. 성공 기준: 받은 견적 → 고른 요청 비율 ──
  /** 요청 상세에서 받은 견적을 봄(열 때 한 번). unseen_count = 처음 보는 견적 수 */
  view_quote_detail: {
    quote_request_id: string;
    status: string;
    quote_count: number;
    unseen_count: number;
  };
  /** 견적 카드에서 그 가게와 채팅을 엶(고르기 전 "채팅으로 묻기"·고른 뒤 "채팅하기") */
  engage_quote_chat: { quote_request_id: string; store_type: QuoteStoreType; chosen: boolean };
  /** 고르기 창에서 "고르기"를 누름(서버 응답 전). rechoose = 이미 고른 뒤 다른 견적으로 바꿈 */
  request_quote_choose: { quote_request_id: string; store_type: QuoteStoreType; rechoose: boolean };
  /** 고른 견적으로 예약하기(기획 I-01): 예약신청을 누름 → 성공(예약 ID) / 실패 */
  request_quote_reservation: { quote_request_id: string };
  success_quote_reservation: { quote_request_id: string; reservation_id: string };
  fail_quote_reservation: { quote_request_id: string; fail_reason: string };
  /** 견적을 골랐음(서버 응답) */
  success_quote_choose: {
    quote_request_id: string;
    store_type: QuoteStoreType;
    rechoose: boolean;
    quote_count: number;
  };
  /** 고르지 못함(마감·다른 기기에서 바뀜 등 서버 오류) */
  fail_quote_choose: { quote_request_id: string; fail_reason: "api_error" };

  // ── AI 연결(I-110) ──
  /**
   * 챗GPT·클로드 같은 AI가 MCP(/mcp) 도구를 부름. client는 어느 AI인지(링크의 utm_source와 같은 이름, 모르면 ai).
   * is_success = false: 없는 상품·동네이거나 서버 오류. 손님이 물은 말은 보내지 않는다
   */
  request_ai_tool: { tool: string; client: string; is_success: boolean };

  // ── 견적 링크(I-46 SC-19, 입점 전 가게 사장님 — 로그인 없음) ──
  /** 사장님이 견적 링크를 엶(한 번). state = 이 가게 쪽 상태 */
  view_quote_link: { quote_request_id: string; state: QuoteLinkState };
  /** 링크에서 견적을 보냄·고침(서버 응답) */
  success_quote_link_submit: {
    quote_request_id: string;
    edited: boolean;
    similarity: string;
    photo_count: number;
    /** 손님이 연락할 곳을 몇 개 적었나(0이면 대화만, 11-13) */
    contact_count: number;
  };
  /** 링크에서 "어려워요"로 답함 */
  success_quote_link_decline: { quote_request_id: string; reason: string };
  /** 링크 안 대화에서 사장님이 글을 보냄(글 내용은 보내지 않는다) */
  success_quote_link_chat: { quote_request_id: string };

  // ── 채팅(I-11) ── 성공 기준: 문의 → 예약 전환율(같은 가게 store_id로 success_reservation과 잇는다)
  /** 채팅 입구를 누름(채팅이 열려 있을 때만 보임) */
  engage_chat_entry: { entry_point: ChatEntryPoint; store_id?: string };
  /** 글이 보내짐(서버 응답). is_first = 이 가게에 처음 보내 방이 생김. 글 내용은 보내지 않는다 */
  success_chat_message: {
    thread_id: string;
    store_id: string | null;
    is_first: boolean;
    photo_count: number;
    with_card: boolean;
  };
}

export type AnalyticsEventName = keyof AnalyticsEventMap;
