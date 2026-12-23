/**
 * 오류·분석 기록(주소·이동 기록)에서 지우는 것. 손님 웹 `scrubLinkToken`·소개 사이트 `scrubUrlText`와 같은 규칙.
 * - 소셜 로그인 콜백의 code·state와 가입표(11-16 밤 검토 — 네이버 state는 취소하고 돌아오면 30분 동안 다시 쓰는 값),
 *   애플 콜백의 appleName(애플이 처음 한 번 주는 실명, 서버 apple/callback이 실어 보냄, 11-26 검토)
 * - 주문 찾기에 친 손님 이름·전화번호(화면 ?q=, 요청 keyword=, 12-23 검토)
 * - 손님 웹 견적 링크 열쇠(/q/열쇠)·손님 위치: PostHog가 처음 들어온 주소를 .picakes.com 쿠키로 세 웹이 나눠 써서,
 *   견적 링크로 들어와 입점한 사장님은 사장님 웹 이벤트·사람 속성에도 그 열쇠가 실린다(12-23 독립 검토)
 *
 * 값은 따옴표·꺾쇠에서 멈춘다 — 자동 수집의 요소 글($elements_chain)은 한 줄이라, 공백까지 지우면 뒤 요소가 통째로 사라진다.
 */
const PATTERNS: [RegExp, string][] = [
  [/([?&](?:code|state|registerToken|appleName|q|keyword)=)[^&#\s"'<>]+/g, "$1[token]"],
  [/\/q\/[A-Za-z0-9_-]+/g, "/q/[token]"],
  [/\/quote-links\/[A-Za-z0-9_-]+/g, "/quote-links/[token]"],
  [/([?&](?:latitude|longitude)=)[^&#\s"'<>]+/g, "$1[좌표]"],
];

export function scrubAuthQuery(value: string): string {
  let out = value;
  for (const [re, to] of PATTERNS) out = out.replace(re, to);
  return out;
}
