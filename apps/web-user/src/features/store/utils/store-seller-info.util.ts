import type { StoreSellerInfo } from "@/apps/web-user/features/store/types/store.type";

/**
 * 판매자 정보(전자상거래법 제20조 제2항): 통신판매중개자는 판매자의 상호·대표자·주소·전화·사업자등록번호를
 * 주문(청약) 전까지 손님에게 알린다(hq 법무 점검표 3번·LG-01). 예약 확인 창(상품 예약·견적 예약 공용)의
 * "거래 당사자" 칸 한 곳에만 보인다 — 가게·상품 화면에는 두지 않는다(2026-12-21 운영자 "과한 것은 빼기").
 * 값은 서버가 가게 상세에 따로 보낸다(예시·심사용 가게는 null).
 */

/** 사업자등록번호 10자리는 000-00-00000으로, 그 밖의 꼴은 그대로 */
export function formatBusinessNo(value: string | null | undefined): string {
  const raw = (value ?? "").trim();
  const digits = raw.replace(/-/g, "");
  if (/^\d{10}$/.test(digits)) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
  }
  return raw;
}

/** 손님 웹 맨 아래 운영사 정보와 같은 꼴("상호 ○ · 대표 ○", "사업자등록번호 ○", "주소 ○", "전화 ○"). 빈 값은 뺀다 */
export function sellerInfoLines(sellerInfo: StoreSellerInfo | null | undefined): string[] {
  if (!sellerInfo) return [];
  const t = (value: string | null | undefined) => (value ?? "").trim();
  const head = [
    t(sellerInfo.businessName) && `상호 ${t(sellerInfo.businessName)}`,
    t(sellerInfo.representativeName) && `대표 ${t(sellerInfo.representativeName)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const businessNo = formatBusinessNo(sellerInfo.businessNo);
  return [
    head,
    businessNo && `사업자등록번호 ${businessNo}`,
    t(sellerInfo.address) && `주소 ${t(sellerInfo.address)}`,
    t(sellerInfo.phoneNumber) && `전화 ${t(sellerInfo.phoneNumber)}`,
  ].filter((line): line is string => Boolean(line));
}
