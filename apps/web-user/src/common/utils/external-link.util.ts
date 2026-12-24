import {
  isWebViewEnvironment,
  openExternalInApp,
} from "@/apps/web-user/common/utils/webview.bridge";

/**
 * 바깥 링크(카카오톡 채팅·인스타·메일·전화·문자): 앱이면 앱이 휴대폰 브라우저·그 앱으로 열고, 열 앱이 없으면 reject.
 * 브라우저면 웹 주소는 새 창, mailto·tel은 그 자리에서(열렸는지 알 수 없어 늘 resolve). 열리지 않을 때 대신할 길은 useOpenExternal
 */
export function openExternalUrl(url: string): Promise<void> {
  if (isWebViewEnvironment()) {
    return openExternalInApp(url);
  }
  if (/^https?:/i.test(url)) {
    window.open(url, "_blank", "noopener,noreferrer");
    return Promise.resolve();
  }
  window.location.href = url;
  return Promise.resolve();
}

/**
 * 우리 화면 밖 웹 주소(지도 길찾기·홈 배너의 바깥 주소)를 연다. 앱이면 휴대폰이 열고(그 주소를 받는 앱이 있으면 그 앱 —
 * 네이버·카카오·애플 지도 등), 앱이 열지 못하면 지금처럼 이 화면에서. 브라우저면 새 탭.
 * 앱 안 웹뷰는 새 창 요청(`window.open`·`target=_blank`)도 같은 화면에 열어(앱 약속 bridge-contract), 주소창 없는
 * 바깥 페이지가 우리 화면처럼 보였다(12-23 검토 — 픽업하러 가는 길찾기·바깥 배너)
 */
export function openWebOutside(url: string): void {
  openExternalUrl(url).catch(() => {
    window.location.href = url;
  });
}

/**
 * 가게 카카오톡 채널 1:1 채팅 주소. 사장님은 채널 ID(예: "_xeaCon")를 적지만 주소 전체를 붙여 넣는 경우도 받는다.
 * 비었거나 알아볼 수 없으면 null
 */
export function storeKakaoChatUrl(channelId?: string | null): string | null {
  const raw = (channelId ?? "").trim();
  if (!raw) return null;
  const id = raw.match(/pf\.kakao\.com\/(_[A-Za-z0-9]+)/)?.[1] ?? raw.replace(/^@/, "");
  return /^_[A-Za-z0-9]+$/.test(id) ? `https://pf.kakao.com/${id}/chat` : null;
}

/** 가게 인스타그램 프로필 주소. "@이름"·주소 전체도 받는다. 비었거나 알아볼 수 없으면 null */
export function storeInstagramUrl(instagramId?: string | null): string | null {
  const raw = (instagramId ?? "").trim();
  if (!raw) return null;
  const id = (raw.match(/instagram\.com\/@?([A-Za-z0-9._]+)/i)?.[1] ?? raw).replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(id) ? `https://instagram.com/${id}` : null;
}
