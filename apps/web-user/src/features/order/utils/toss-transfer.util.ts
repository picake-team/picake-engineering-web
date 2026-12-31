import { getBankLabel } from "@/apps/web-user/common/utils/bank.util";

/**
 * 토스 송금 화면 주소. 은행은 토스가 알아보는 한글 짧은 이름이어야 한다("국민"·"농협"처럼 "은행"과 영문을 뺀 이름) —
 * 서버 값(KB_KOOKMIN)을 그대로 실어 은행이 채워지지 않았다(12-23 검토). 공개된 규격은 없고, 실제로 쓰이는 공개 예시들의 모양을 따른다
 * (2026-12-31 운영자가 휴대폰에서 확인).
 */
const TOSS_BANK_NAME: Record<string, string> = {
  KB_KOOKMIN: "국민",
  NH_NONGHYUP: "농협",
  IBK: "기업",
  KDB: "산업",
  IM_BANK_DAEGU: "iM뱅크",
};

export function tossTransferUrl({
  bankName,
  accountNumber,
  amount,
}: {
  bankName: string | null | undefined;
  accountNumber: string | null | undefined;
  amount: number;
}): string {
  const params = new URLSearchParams({
    bank: TOSS_BANK_NAME[bankName ?? ""] ?? getBankLabel(bankName),
    // 하이픈·띄어쓰기를 빼고 숫자만
    accountNo: (accountNumber ?? "").replace(/\D/g, ""),
    amount: String(amount),
  });
  return `supertoss://send?${params}`;
}
