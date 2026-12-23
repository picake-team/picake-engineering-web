/**
 * 사장님 견적 링크(/q/열쇠, 기획 I-46 SC-19)의 열쇠는 그 가게로서 견적을 보내고 손님과 대화하는 권한이다.
 * 분석(PostHog)·오류(Sentry) 기록에 주소째 남지 않게 열쇠 자리를 지운다(11-12 검토).
 * 화면 주소 `/q/열쇠`와 그 화면이 부르는 API `/quote-links/열쇠` 둘 다.
 */
// 값은 따옴표·꺾쇠에서 멈춘다 — 자동 수집의 요소 글($elements_chain)은 한 줄이라, 공백까지 지우면 뒤 요소가 통째로 사라진다
const LINK_TOKEN_PATTERNS: [RegExp, string][] = [
  [/\/q\/[A-Za-z0-9_-]+/g, "/q/[token]"],
  [/\/quote-links\/[A-Za-z0-9_-]+/g, "/quote-links/[token]"],
  // 소셜 가입표(저장소를 못 쓰는 브라우저만 주소에 실림 — 카카오 번호·이름이 들어 있다)
  [/registerToken=[^&#\s"'<>]+/g, "registerToken=[token]"],
  // 소셜 로그인 콜백 주소의 code·state(네이버 state는 취소하고 돌아오면 30분 동안 다시 쓰는 값, 11-16 밤 검토),
  // 애플 콜백의 appleName(애플이 처음 한 번 주는 실명 — app/auth/login/apple/route.ts가 실어 보냄, 11-26 검토)
  [/([?&](?:code|state|appleName)=)[^&#\s"'<>]+/g, "$1[token]"],
  // 손님 위치(거리순·동네 찾기 요청) — 위치 약관 "서버에 저장하지 않습니다"(12-23 검토)
  [/([?&](?:latitude|longitude)=)[^&#\s"'<>]+/g, "$1[좌표]"],
  // 사장님 웹 주소의 q는 주문 찾기에 친 손님 이름·번호다. PostHog가 처음 들어온 주소를 세 웹이 나눠 써서 여기 이벤트에도
  // 실릴 수 있다(손님 웹의 q는 케이크 검색어라 그대로 둔다)
  [/(\/\/seller[^/\s"'<>]*\/[^\s"'<>]*?[?&]q=)[^&#\s"'<>]+/g, "$1[token]"],
];

export function scrubLinkToken(value: string): string {
  let out = value;
  for (const [re, to] of LINK_TOKEN_PATTERNS) out = out.replace(re, to);
  return out;
}

/** 지금 화면이 견적 링크인지(녹화를 멈출 때) */
export function isQuoteLinkPath(pathname: string): boolean {
  return /^\/q\//.test(pathname);
}
