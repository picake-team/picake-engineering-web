/** 주문 확인에서 '예약신청'을 눌렀을 때 처음으로 비어 있는 곳 */
export type ContactFieldKey = "name" | "phone" | "agreements";

/** 예약신청에 더 필요한 것 중 화면 위에서부터 첫 번째. 로그인 전에는 예약자 칸을 비워 둬도 된다(가입 정보로 채움) */
export function firstMissingContactField(values: {
  isAuthenticated: boolean;
  reserverName: string;
  reserverPhone: string;
  allAgreed: boolean;
}): ContactFieldKey | null {
  if (values.isAuthenticated && !values.reserverName.trim()) return "name";
  if (values.isAuthenticated && !values.reserverPhone.trim()) return "phone";
  return values.allAgreed ? null : "agreements";
}
