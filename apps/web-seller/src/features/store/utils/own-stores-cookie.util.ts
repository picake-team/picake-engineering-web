/**
 * 이 브라우저에서 관리하는 스토어를 손님 웹에 알린다(기획 I-119).
 * 사장님이 손님 화면에서 로그인하지 않고 자기 스토어를 봐도 "방문한 손님"으로 세지 않게, 손님 웹과 함께 읽는
 * picakes.com 쿠키에 스토어 id만 남긴다. 손님 웹 store-visit.util이 같은 이름으로 읽는다.
 * 사파리는 화면이 적은 쿠키를 7일만 두므로, 그보다 오래 사장님 화면을 열지 않았으면 손님으로 셀 수 있다.
 */
const OWN_STORES_COOKIE = "picake_own_stores";
/** 쿠키에 그대로 쓸 수 있는 글자(스토어 id는 영문·숫자) */
const SEPARATOR = ".";
const SITE_DOMAIN = "picakes.com";
const MAX_STORES = 10;
const KEEP_SECONDS = 180 * 24 * 60 * 60;

function readStoreIds(cookie: string): string[] {
  const saved = cookie
    .split(";")
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${OWN_STORES_COOKIE}=`));
  if (!saved) return [];
  return saved
    .slice(OWN_STORES_COOKIE.length + 1)
    .split(SEPARATOR)
    .filter(Boolean);
}

/** 쿠키에 적을 글. 이미 있던 스토어(다른 계정·staging에서 적은 것)도 남긴다. 로컬은 포트가 달라도 쿠키를 함께 쓴다 */
export function buildOwnStoresCookie(
  storeIds: string[],
  currentCookie: string,
  hostname: string,
): string {
  const ids = [...new Set([...storeIds, ...readStoreIds(currentCookie)])].slice(0, MAX_STORES);
  const onSite = hostname === SITE_DOMAIN || hostname.endsWith(`.${SITE_DOMAIN}`);
  return [
    `${OWN_STORES_COOKIE}=${ids.join(SEPARATOR)}`,
    "Path=/",
    `Max-Age=${KEEP_SECONDS}`,
    "SameSite=Lax",
    ...(onSite ? [`Domain=${SITE_DOMAIN}`, "Secure"] : []),
  ].join("; ");
}

export function rememberOwnStores(storeIds: string[]): void {
  if (storeIds.length === 0) return;
  document.cookie = buildOwnStoresCookie(storeIds, document.cookie, window.location.hostname);
}
