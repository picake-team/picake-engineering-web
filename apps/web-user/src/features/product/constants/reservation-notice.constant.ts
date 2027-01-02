import { BUSINESS_INFO } from "@/apps/web-user/common/constants/site.constants";

/** 예약신청을 누르기 전에 손님이 보는 안내. 예약 창과 AI가 대신 예약할 때(features/ai) 같은 말을 쓴다 */
export const RESERVATION_NOTICE = {
  /** 통신판매중개자 고지(전자상거래법 제20조 ①, 시행규칙 제11조의2 ①3: 청약 확인 절차에서 알림) */
  PARTY: `${BUSINESS_INFO.name}는 통신판매중개자로서 통신판매의 당사자가 아니에요. 예약한 케이크와 거래에 대한 책임은 가게에 있어요.`,
  NO_SHOW: "노쇼하면 서비스 이용이 제한될 수 있어요.",
  CHANGE: "픽업 날짜와 옵션은 예약신청 상태에서만 바꿀 수 있어요.",
} as const;
