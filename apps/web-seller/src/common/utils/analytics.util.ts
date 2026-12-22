import { withPostHog } from "@/apps/web-seller/common/config/posthog.config";
import { PHONE_MAX_WIDTH_PX } from "@/apps/web-seller/common/constants/screen.constant";
import { sellerSurface } from "@/apps/web-seller/common/utils/webview.bridge";

/**
 * 판매자 웹 PostHog 커스텀 이벤트(손님 웹 `trackEvent`와 같은 정책: 키가 없으면 보내지 않고, 실패해도 화면은 그대로).
 * 이름은 이벤트 텍소노미 규칙(행동_대상)을 따른다. 행동은 view_·engage_·request_·success_·fail_ 다섯 가지뿐이다(click_ 같은 다른 말을 쓰지 않는다).
 */
export interface SellerAnalyticsEventMap {
  /** 판매자가 주문 상태를 바꿈(I-48 성공 기준: 앱에서 바꾼 비율) */
  success_order_status_change: {
    from_status: string;
    to_status: string;
    /** app = 판매자 앱, mobile_web = 휴대폰 브라우저, pc = PC 화면 */
    surface: "app" | "mobile_web" | "pc";
    /** 목록에서 바로 처리했는지(상세가 아니라) */
    from_list: boolean;
  };
  /** 판매자 앱 채팅 요청서 카드에서 견적을 보냄·고침(기획 I-46 ②) */
  success_quote_send: {
    quote_request_id: string;
    edited: boolean;
    similarity: string;
    photo_count: number;
    surface: "app" | "mobile_web" | "pc";
  };
  /**
   * PC 주문 화면에서 주문·매출 엑셀을 내려받음(기획 I-54, PC에만). 건수만 보내고 손님 정보는 보내지 않는다.
   * 그날 주문서 인쇄는 새 탭 주소라 $pageview(/stores/…/print/orders)로 센다
   */
  success_order_export: {
    range_preset: "thisMonth" | "lastMonth" | "last3" | "custom";
    /** 고른 기간의 날 수(처음·끝 날 포함) */
    days: number;
    order_count: number;
    manual_order_count: number;
    surface: "pc";
  };
  /**
   * 예시 스토어를 엶(가입 뒤 스토어를 만들기 전에 먼저 둘러보기, 2026-12-17). 가입 → 시작 화면($pageview "/") →
   * 예시 스토어 → 스토어 만들기로 이어지는지 본다
   */
  success_demo_store_open: {
    surface: "app" | "mobile_web" | "pc";
  };
  /**
   * 스토어 만들기를 누름. start = 가입 뒤 시작 화면 "바로 스토어 만들기", demo_band = 예시 스토어 맨 위 "내 스토어 만들기".
   * 2026-12-22 규칙에 맞게 이름을 바꿈 — 그 전 기록은 click_store_create
   */
  engage_store_create: {
    from: "start" | "demo_band";
    surface: "app" | "mobile_web" | "pc";
  };
  /** 판매자 앱에서 "어려워요"로 답함 */
  success_quote_decline: {
    quote_request_id: string;
    reason: string;
    surface: "app" | "mobile_web" | "pc";
  };
}

export function trackSellerEvent<T extends keyof SellerAnalyticsEventMap>(
  event: T,
  properties: SellerAnalyticsEventMap[T],
): void {
  withPostHog((posthog) => posthog.capture(event, properties));
}

/** 지금 화면이 어디서 쓰이는지(앱 / 휴대폰 브라우저 / PC). 이벤트의 surface 값 */
export function currentSellerSurface(): "app" | "mobile_web" | "pc" {
  return sellerSurface(window.matchMedia(`(max-width: ${PHONE_MAX_WIDTH_PX}px)`).matches);
}
