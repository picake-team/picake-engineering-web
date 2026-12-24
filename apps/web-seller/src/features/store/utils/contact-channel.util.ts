/**
 * 손님 연락 채널 칸에 적은 값에서 ID만 꺼낸다. 주소를 통째로 붙여 넣거나 "@"를 붙여도 받고, 알아볼 수 없으면 null.
 * 손님 화면(web-user external-link.util)은 ID 꼴이 아니면 단추를 아예 보이지 않아, 채널 이름("달콤케이크")을 적으면
 * 사장님 화면에는 켜짐인데 손님에게는 안 보였다(12-23 검토)
 */

/** "https://pf.kakao.com/_xeaCon/chat" → "_xeaCon" */
export function toKakaoChannelId(raw: string): string | null {
  const id = raw.match(/pf\.kakao\.com\/(_[A-Za-z0-9]+)/i)?.[1] ?? raw.trim().replace(/^@/, "");
  return /^_[A-Za-z0-9]+$/.test(id) ? id : null;
}

/** 프로필이 아닌 인스타그램 주소(게시물·릴스·공유 등)의 첫 칸 — 서버 naver-place-store-prefill.util과 같게 */
const NOT_PROFILE = ["p", "reel", "reels", "stories", "explore", "tv", "share", "accounts", "_u"];

/** "https://www.instagram.com/picake_app?igsh=…"·"@picake_app" → "picake_app" */
export function toInstagramId(raw: string): string | null {
  const path = raw.match(/instagram\.com\/@?([A-Za-z0-9._]+)/i)?.[1];
  if (path && NOT_PROFILE.includes(path)) return null;
  const id = path ?? raw.trim().replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(id) ? id : null;
}
