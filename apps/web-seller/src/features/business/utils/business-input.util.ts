/**
 * 사업자 정보 칸에 붙여 넣은 값 정리. 사업자등록증·카톡에서 "123-45-67890", "2023-05-12"처럼 붙여 넣으면
 * 숫자 칸(parseInt)이 첫 하이픈 앞까지만 읽어 "123", "2023"만 남았다(12-23 검토 — 가입한 사장님 3명이 멈춘 화면).
 */

/** 사업자등록번호: 숫자만 10자리까지 */
export function toBusinessNoDigits(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 10);
}

/** 개업일: "2023년 5월 2일"·"2023. 5. 2."·"2023-05-02" → "20230502". 치는 중이면 숫자만 8자리까지 */
export function toStartDateDigits(raw: string): string {
  const written = raw.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})(?!\d)/);
  if (!written) return raw.replace(/\D/g, "").slice(0, 8);
  const [, year, month, day] = written;
  return `${year}${month.padStart(2, "0")}${day.padStart(2, "0")}`;
}
