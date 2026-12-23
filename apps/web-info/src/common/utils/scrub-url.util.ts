/**
 * 분석 기록에서 지우는 주소 조각. PostHog는 처음 들어온 주소를 .picakes.com 쿠키로 세 웹(손님·사장님·소개)이 나눠 쓴다 —
 * 견적 링크(손님 웹 /q/열쇠)로 들어온 사장님이 "입점 알아보기"로 소개 페이지에 오면 그 열쇠가 여기 이벤트에도 실린다(12-23 검토).
 * 손님 웹 `scrubLinkToken`·사장님 웹 `scrubAuthQuery`와 같은 규칙: 견적 링크 열쇠, 로그인 코드·가입표, 손님 위치,
 * 사장님 웹 주문 찾기에 친 손님 이름·번호(q). 손님 웹의 q(케이크 검색어)와 utm은 그대로 둔다.
 */
const PATTERNS: [RegExp, string][] = [
  [/\/q\/[A-Za-z0-9_-]+/g, "/q/[token]"],
  [/\/quote-links\/[A-Za-z0-9_-]+/g, "/quote-links/[token]"],
  [/([?&](?:code|state|registerToken|appleName)=)[^&#\s"'<>]+/g, "$1[token]"],
  [/([?&](?:latitude|longitude)=)[^&#\s"'<>]+/g, "$1[좌표]"],
  [/(\/\/seller[^/\s"'<>]*\/[^\s"'<>]*?[?&]q=)[^&#\s"'<>]+/g, "$1[token]"],
];

export function scrubUrlText(value: string): string {
  let out = value;
  for (const [re, to] of PATTERNS) out = out.replace(re, to);
  return out;
}

/** 객체·배열 안의 글자까지. 날짜 같은 특별한 값은 그대로 */
export function scrubDeep(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return scrubUrlText(value);
  if (depth > 5 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrubDeep(v, depth + 1));
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrubDeep(v, depth + 1)]));
}
