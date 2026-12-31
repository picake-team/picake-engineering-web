/**
 * 관리자가 마지막으로 화면을 쓴 때. 한 시간 넘게 쓰지 않으면 로그아웃한다(2026-12-31) — 손님·사장님 정보가 보이는 화면이
 * 켜 둔 컴퓨터에 그대로 남지 않게. 탭을 여러 개 열어도 한 곳에서 쓰면 이어지도록 저장소에 둔다.
 */
const LAST_ACTIVE_KEY = "admin:lastActiveAt";

export const IDLE_LOGOUT_MS = 60 * 60 * 1000;

export function markActive(now: number = Date.now()): void {
  localStorage.setItem(LAST_ACTIVE_KEY, String(now));
}

/** 적힌 때가 없으면(이 기능이 나가기 전에 로그인함) 방금 쓴 것으로 본다 */
export function isIdleTooLong(now: number = Date.now()): boolean {
  const last = Number(localStorage.getItem(LAST_ACTIVE_KEY));
  return last > 0 && now - last > IDLE_LOGOUT_MS;
}
