import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import type { OAuthProvider } from "@/apps/web-user/common/types/analytics.type";

/**
 * 소셜 로그인이 돌아오지 못한 것(튕김) 알아채기.
 *
 * ChatGPT 아이폰 앱 안 브라우저는 우리 사이트가 다른 사이트(카카오·애플 로그인 화면)로 넘어가는 순간 창이 닫히고,
 * 손님이 링크를 다시 누르면 처음 주소가 새 창에서 열린다(2026-12-21 바깥 손님이 4번 시도, 매번 새 창).
 * 이 브라우저는 UA가 Safari와 같아 미리 알아볼 수 없어서, 실제로 튕긴 뒤에 알아챈다.
 *
 * - 아이폰에서 로그인 버튼을 누를 때 이 기기(localStorage)에 표시를 남긴다(새 창이어도 같은 앱 안이면 남아 있다).
 *   튕김은 아이폰(ChatGPT)에서만 봤고, PC는 로그인 화면을 둔 채 새 탭으로 사이트를 여는 일이 흔해 잘못 뜰 수 있어서 아이폰만.
 * - 로그인 처리 화면(`/auth/…`)이 열리면 지운다(성공·취소·오류 모두 처리 화면을 거친다).
 * - 처리 화면에 닿지 못한 채 1분 안에 사이트가 **링크로 새로 열리면** 튕긴 것으로 본다. 아닌 것:
 *   뒤로 가기·새로 고침(뒤로 가기로 되살아난 화면은 부르는 쪽이 지우기만 한다),
 *   로그인 회사·우리 사이트에서 넘어온 페이지와 약관 페이지(동의 화면의 약관 "보기"가 새 탭으로 열 수 있다).
 * - 앱(웹뷰)은 로그인이 같은 웹뷰 안에서 끝나서 쓰지 않는다.
 */

const PENDING_KEY = "picake:loginPending";

/** 누른 뒤 이 시간 안에 다시 열려야 튕김으로 본다(12-21 기록은 2~6초 뒤) */
export const LOGIN_BOUNCE_WINDOW_MS = 60 * 1000;

/** 로그인 회사 화면(카카오·네이버·구글·애플). 여기서 넘어온 페이지는 튕김이 아니다 */
const PROVIDER_HOST = /(^|\.)(kakao\.com|naver\.com|google\.com|apple\.com)$/;

/** 약관(로그인 회사 동의 화면의 "보기"가 연다) */
const TERMS_PATH_PREFIX = "/mypage/terms/";

/**
 * login: 로그인 버튼을 눌렀다. browser: 튕긴 뒤 "Safari로 열기"를 눌렀다
 * (Safari가 열리지 않고 앱 안 브라우저만 닫혔다가 다시 열리면 주소 복사로 바꿔 보인다)
 */
export type LoginPendingKind = "login" | "browser";

export interface LoginPending {
  kind: LoginPendingKind;
  provider: OAuthProvider;
  /** 누른 곳(경로+쿼리, 화면이 정했으면 그 주소). 다른 브라우저로 열 때 이 화면으로 */
  from: string;
  at: number;
}

/** 이 문서를 어떻게 열었나(Navigation Timing). 모르면 "navigate" */
export type PageNavigationType = "navigate" | "reload" | "back_forward" | "prerender";

/** 새로 연 페이지 */
export interface OpenedPage {
  pathname: string;
  navigationType: PageNavigationType;
  /** `document.referrer`(없으면 "") */
  referrer: string;
  /** 이 사이트(`window.location.host`) */
  host: string;
}

const PROVIDERS: readonly OAuthProvider[] = ["kakao", "naver", "google", "apple"];

/**
 * 다른 브라우저에서 이어 열 주소를 지금 화면이 정한다(없으면 지금 주소). 기기에 남긴 것은 브라우저마다 따로라
 * 견적 요청서처럼 쓰던 내용이 있는 화면은 그 내용을 주소에 담는다 — 그러지 않으면 Safari에서 빈 요청서가 열린다
 */
let loginResumePath: (() => string) | null = null;

export function setLoginResumePath(path: (() => string) | null): void {
  loginResumePath = path;
}

function write(pending: LoginPending): void {
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    // 저장소를 못 쓰면 튕김을 알아채지 못할 뿐 로그인은 그대로
  }
}

function parse(raw: string): LoginPending | null {
  try {
    const value = JSON.parse(raw) as Partial<LoginPending> | null;
    if (!value || (value.kind !== "login" && value.kind !== "browser")) return null;
    if (!PROVIDERS.includes(value.provider as OAuthProvider)) return null;
    if (typeof value.from !== "string" || typeof value.at !== "number") return null;
    return value as LoginPending;
  } catch {
    return null;
  }
}

/**
 * 로그인 버튼을 누를 때(다른 사이트로 넘어가기 바로 전). 아이폰만.
 * 앱(웹뷰)이면 남기지 않는다 — 로그인이 같은 웹뷰 안에서 끝난다(`isWebViewEnvironment`와 같은 기준을 직접 본다:
 * 그 파일은 앱 통신·가게 저장소를 함께 불러와 이 작은 유틸이 무거워진다)
 */
export function markLoginStart(provider: OAuthProvider, now = Date.now()): void {
  if (window.PicakeApp != null) return;
  if (!isIosDevice(window.navigator.userAgent, window.navigator.maxTouchPoints)) return;
  const { pathname, search } = window.location;
  write({
    kind: "login",
    provider,
    from: loginResumePath?.() ?? `${pathname}${search}`,
    at: now,
  });
}

/** 튕긴 뒤 "Safari로 열기"를 누를 때 */
export function markOpenInBrowser(
  pending: Pick<LoginPending, "provider" | "from">,
  now = Date.now(),
): void {
  write({ kind: "browser", provider: pending.provider, from: pending.from, at: now });
}

export function clearLoginPending(): void {
  try {
    window.localStorage.removeItem(PENDING_KEY);
  } catch {
    // 지우지 못하면 1분이 지나 저절로 무시된다
  }
}

/** 이 문서를 어떻게 열었나. 브라우저가 알려 주지 않으면 "navigate" */
export function currentNavigationType(): PageNavigationType {
  try {
    const entry = window.performance?.getEntriesByType?.("navigation")?.[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (entry?.type) return entry.type as PageNavigationType;
    // 옛 브라우저: 0 링크, 1 새로 고침, 2 뒤로·앞으로
    const legacy = window.performance?.navigation?.type;
    if (legacy === 1) return "reload";
    if (legacy === 2) return "back_forward";
  } catch {
    // 모르면 아래
  }
  return "navigate";
}

function referrerHost(referrer: string): string {
  try {
    return referrer ? new URL(referrer).host : "";
  } catch {
    return "";
  }
}

/**
 * 페이지를 새로 열 때 한 번 부른다. 튕겼으면 그 표시를 돌려준다.
 * 표시는 어느 경우든 지운다 — 한 번 누른 것은 한 번만 알아챈다.
 */
export function takeLoginBounce(page: OpenedPage, now = Date.now()): LoginPending | null {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  clearLoginPending();

  // 로그인 처리 화면에 닿았다 · 뒤로 가기(취소)·새로 고침으로 돌아왔다
  if (page.pathname.startsWith("/auth/")) return null;
  if (page.navigationType === "back_forward" || page.navigationType === "reload") return null;
  // 동의 화면의 약관 "보기" 같은 것: 로그인 회사·우리 사이트에서 넘어왔거나 약관 페이지
  if (page.pathname.startsWith(TERMS_PATH_PREFIX)) return null;
  const from = referrerHost(page.referrer);
  if (from && (from === page.host || PROVIDER_HOST.test(from))) return null;

  const pending = parse(raw);
  if (!pending) return null;
  const age = now - pending.at;
  if (age < 0 || age > LOGIN_BOUNCE_WINDOW_MS) return null;
  return pending;
}

/**
 * 다른 브라우저에서 열 주소. 누른 화면으로 — 로그인·가입 화면(`/auth/…`)은 가입표가 그 창에만 있어 열어도 소용없으니 홈
 */
export function loginBrowserUrl(origin: string, from: string): string {
  const safe =
    from.startsWith("/") && !from.startsWith("//") && !from.startsWith("/auth/")
      ? from
      : PATHS.HOME;
  return `${origin}${safe}`;
}

/** 아이폰·아이패드(아이패드는 맥처럼 알리기도 한다) — 튕김을 알아챌 기기 */
export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

/**
 * 아이폰 Safari로 바로 여는 주소(iOS 17부터). 앱 안 브라우저가 이 주소를 넘겨주지 않으면 아무 일도 없다 —
 * 부르는 쪽이 주소 복사로 대신한다
 */
export function safariOpenUrl(httpsUrl: string): string {
  return httpsUrl.replace(/^https:\/\//, "x-safari-https://");
}
