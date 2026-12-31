import type { SellerOpenOrdersResponseDto } from "@/apps/web-admin/features/member-management/types/member-management.dto";

/**
 * 회원 관리 상수
 */

/** 회원 목록 페이지당 항목 수 */
export const MEMBER_LIST_PAGE_SIZE = 20;

export const endLoginsConfirm = (name: string) =>
  `'${name}' 계정을 모든 기기에서 로그아웃시킬까요?\n\n다시 로그인하면 그대로 쓸 수 있습니다.`;

/** 판매자를 비활성 처리하기 전에 보여 줄 글 — 진행 중 예약이 어떻게 되는지 알고 누르게 한다 */
export function suspendSellerConfirm(
  name: string,
  { unpaid, paid }: SellerOpenOrdersResponseDto,
): string {
  return [
    `'${name}' 판매자 계정을 비활성 처리할까요?`,
    "",
    "· 로그인이 막히고 새 예약을 받지 않습니다.",
    unpaid > 0 && `· 입금 전 예약 ${unpaid}건은 취소되고 손님에게 알림이 갑니다(되돌릴 수 없음).`,
    paid > 0 &&
      `· 입금한 예약 ${paid}건은 그대로 남습니다. 만들어 줄지 환불할지 손님·사장님과 먼저 이야기해 주세요.`,
  ]
    .filter((line) => line !== false)
    .join("\n");
}
