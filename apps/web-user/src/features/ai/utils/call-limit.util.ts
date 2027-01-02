const WINDOW_MS = 60_000;
const MAX_CALLS = 50;
const MAX_CALLERS = 1000;

const callers = new Map<string, { count: number; resetAt: number }>();

/**
 * 한 곳(IP)에서 1분에 50번까지. 로그인 없이 여는 주소라, 되풀이해 부르면 상품·가게 화면이 같이 쓰는 서버 한도(길마다 1분 100번)가
 * 닳는다. 찾기는 맞는 것이 없으면 가까운 곳으로 한 번 더 불러서 절반으로 둔다. 함수 하나 안에서만 세는 대략의 한도다
 */
export function isOverCallLimit(caller: string, now = Date.now()): boolean {
  const seen = callers.get(caller);
  if (seen && seen.resetAt > now) {
    seen.count += 1;
    return seen.count > MAX_CALLS;
  }
  if (callers.size >= MAX_CALLERS) callers.clear();
  callers.set(caller, { count: 1, resetAt: now + WINDOW_MS });
  return false;
}
