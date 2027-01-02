import type { CaptureResult, PostHog } from "posthog-js";
import { isQuoteLinkPath, scrubLinkToken } from "@/apps/web-user/common/utils/link-token.util";
import { isSyntheticBrowser } from "@/apps/web-user/common/utils/synthetic-traffic.util";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com";
const NODE_ENV = process.env.NEXT_PUBLIC_NODE_ENV ?? "development";

/** PostHog 이벤트를 앱/환경별로 구분하기 위한 전역 속성 */
const SUPER_PROPERTIES = {
  app: "web-user",
  environment: NODE_ENV,
};

/**
 * $current_url/$referrer 쿼리스트링에 남을 수 있는 민감정보 파라미터.
 * 소셜 로그인 콜백(OAuth code)·가입 화면(이메일)에서 실제로 관측된 키들.
 */
const SENSITIVE_URL_PARAMS = [
  "code",
  // 네이버 로그인 콜백의 state(한 번 쓰고 지우지만 남기지 않는다)
  "state",
  "token",
  "access_token",
  "id_token",
  "googleEmail",
  "appleEmail",
  "googleId",
  "appleId",
  "registerToken",
  "iss",
  "scope",
  "authuser",
];

function sanitizeUrl(rawUrl: string): string {
  // 견적 링크 열쇠(/q/열쇠)는 그 가게 권한이라 지운다
  rawUrl = scrubLinkToken(rawUrl);
  try {
    const url = new URL(rawUrl);
    // /auth/* 는 통째로 OAuth 콜백·가입 플로우라 쿼리스트링 자체가 필요 없음 — 전부 제거
    if (url.pathname.startsWith("/auth/")) {
      url.search = "";
      return url.toString();
    }
    let changed = false;
    for (const key of SENSITIVE_URL_PARAMS) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    return changed ? url.toString() : rawUrl;
  } catch {
    return rawUrl;
  }
}

/** 주소면 민감한 매개변수까지, 길(/q/열쇠)·조각이면 열쇠만 지운다 */
function sanitizeText(value: string): string {
  return /^https?:\/\//.test(value) ? sanitizeUrl(value) : scrubLinkToken(value);
}

/** 녹화에 남는 주소: 우리 주소는 같은 규칙으로, 바깥 주소(카카오 지도 — 좌표·검색어가 실림)는 ? 뒤를 통째로 버린다 */
export function sanitizeReplayUrl(value: string): string {
  try {
    const { hostname } = new URL(value, window.location.href);
    const ours = hostname === window.location.hostname || /(^|\.)picakes\.com$/.test(hostname);
    if (!ours) return value.split("?")[0];
  } catch {
    // 주소가 아니면 같은 규칙으로만
  }
  return sanitizeText(value);
}

/**
 * 이벤트에 실린 모든 글자에서 민감한 주소 조각을 지운다. posthog-js는 $current_url 말고도 처음 들어온 주소
 * ($session_entry_url·$session_entry_pathname, 사람 속성 $initial_current_url)와 열지도 열쇠에 주소를 붙인다(12-23 검토)
 */
function sanitizeDeep(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return sanitizeText(value);
  if (depth > 5 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => sanitizeDeep(v, depth + 1));
  // 날짜 같은 특별한 값은 그대로
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const key = sanitizeText(k);
    const next = sanitizeDeep(v, depth + 1);
    const prev = out[key];
    // 열지도는 주소가 열쇠라, 지운 뒤 같은 주소가 되면 점을 합친다(마지막 것만 남지 않게)
    out[key] = Array.isArray(prev) && Array.isArray(next) ? [...prev, ...next] : next;
  }
  return out;
}

/** 녹화 조각($snapshot)의 내용은 크고 주소는 maskCapturedNetworkRequestFn이 따로 지운다. 사람 속성은 같이 실리니 지운다 */
function sanitizeAllText(event: CaptureResult): void {
  if (event.event !== "$snapshot") {
    event.properties = sanitizeDeep(event.properties) as CaptureResult["properties"];
  }
  if (event.$set) event.$set = sanitizeDeep(event.$set) as CaptureResult["$set"];
  if (event.$set_once)
    event.$set_once = sanitizeDeep(event.$set_once) as CaptureResult["$set_once"];
}

/**
 * 앱 안이면 앱이 알려 준 앱 버전·빌드 번호·OS(앱 레포 docs/bridge-contract.md §1). 브라우저면 빈 객체.
 * 스토어에 남은 앱 버전을 세려고 붙인다 — 웹–앱 약속은 더하기만 하고, 없애는 것은 그 기능이 없는
 * 앱 버전이 다 사라진 뒤라서(2026-11-28~). 앱의 UA는 고정값이라 `$os_version`으로는 알 수 없다.
 */
export function appVersionProperties(app: Window["PicakeApp"]): Record<string, string> {
  if (!app) return {};
  const properties: Record<string, string> = {};
  if (app.version) properties.app_version = app.version;
  if (app.build) properties.app_build = app.build;
  if (app.platform) properties.app_platform = app.platform;
  return properties;
}

/**
 * 전송 직전의 모든 이벤트(수동 $pageview + trackEvent 커스텀 이벤트 전부)에서
 * $current_url/$referrer에 남은 OAuth 코드·이메일 같은 민감정보를 제거하고, surface(app|web)와
 * 앱 안이면 앱 버전(app_version·app_build·app_platform)을 붙입니다.
 * posthog-js가 모든 이벤트에 $current_url을 자동으로 붙이기 때문에, PostHogPageView의
 * 캡처 호출만 고쳐서는 부족합니다(예: /auth/register/google?...&googleEmail=... 페이지에
 * 머무는 동안 발생한 success_signup 같은 커스텀 이벤트에도 같은 URL이 자동으로 붙음).
 */
export function sanitizeEvent(event: CaptureResult | null): CaptureResult | null {
  if (!event?.properties) return event;
  // 손님 앱(웹뷰)인지 브라우저인지. 앱이 넣는 window.PicakeApp이 있는지로 본다
  // (webview.bridge의 isWebViewEnvironment와 같은 기준, 저장소를 불러오지 않으려고 여기서 직접 봄)
  const app = typeof window !== "undefined" ? window.PicakeApp : undefined;
  event.properties.surface = app != null ? "app" : "web";
  Object.assign(event.properties, appVersionProperties(app));
  sanitizeAllText(event);
  return event;
}

/**
 * PostHog 활성화 여부 — Sentry의 isSentryEnabled와 동일한 정책
 * - 키가 설정된 경우만 true
 * - Lighthouse·브라우저 자동화 같은 합성 접속은 실제 방문자처럼 집계되므로 false (synthetic-traffic.util 참고)
 */
export function isPostHogEnabled(): boolean {
  return typeof window !== "undefined" && !!POSTHOG_KEY && !isSyntheticBrowser();
}

/** 불러온 PostHog를 초기화한다(loadPostHog에서 한 번) */
function initClient(posthog: PostHog): void {
  posthog.init(POSTHOG_KEY!, {
    api_host: POSTHOG_HOST,
    ui_host: "https://us.posthog.com",
    capture_pageview: false,
    capture_pageleave: true,
    person_profiles: "identified_only",
    before_send: sanitizeEvent,
    // 사장님 견적 링크(/q)는 손님 앱이 아니고 손님 요청서·대화가 보이는 화면이라 녹화하지 않는다(이벤트는 보냄).
    // 화면을 옮길 때 녹화를 켜고 끄는 일은 PostHogPageView의 isReplayBlockedPath가 맡는다
    disable_session_recording: isReplayBlockedPath(window.location.pathname),
    // 기능 플래그·설문을 쓰지 않는다. 켜 두면 로그인할 때마다 before_send를 거치지 않는 /flags 요청이 처음 들어온 주소를
    // 그대로 보낸다(12-23 독립 검토). 녹화·자동 수집 설정은 다른 요청이라 그대로다. 플래그를 쓰게 되면 이 줄부터 본다
    advanced_disable_feature_flags: true,
    // 녹화에 같이 남는 화면·요청 주소에서도 같은 것을 지운다. 이 함수를 넣으면 posthog-js가 요청 내용의
    // 비밀번호·카드 번호를 가리던 기본 처리가 빠지므로, 프로젝트 설정과 상관없이 머리글·내용은 아예 남기지 않는다
    session_recording: {
      recordHeaders: false,
      recordBody: false,
      maskCapturedNetworkRequestFn: (request) => ({
        ...request,
        name: request.name ? sanitizeReplayUrl(request.name) : request.name,
      }),
    },
    loaded: (ph) => {
      ph.register(SUPER_PROPERTIES);
    },
  });
}

/**
 * 화면 녹화(세션 리플레이)를 하지 않는 주소.
 * - /auth/*: OAuth 콜백·가입 플로우라 이메일 등이 화면에 보인다
 * - /q/*: 사장님 견적 링크(손님 요청서·대화)
 * - /chat·/chat/*: 채팅 목록·방(기획 F-66 "채팅 화면은 녹화하지 않는다"). 말풍선만 가려서 가게 이름·카드·요청서 사진이 남았다(11-18 검토)
 * startSessionRecording()은 disable_session_recording 설정을 덮어쓰므로 화면을 옮길 때마다 이 함수로 판단한다.
 */
export function isReplayBlockedPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith("/auth") || isQuoteLinkPath(pathname) || /^\/chat(\/|$)/.test(pathname)
  );
}

/**
 * PostHog는 처음 쓸 때 따로 불러온다(첫 화면 파일에서 빼서 화면이 먼저 뜨게 — 압축 약 50KB).
 * 불러오기 전에 부른 일(페이지뷰·이벤트·회원 묶기)은 부른 순서대로 불러온 뒤 한다.
 * 키가 없거나 꺼져 있으면 아무것도 불러오지 않는다.
 */
let loading: Promise<PostHog | null> | null = null;

function loadPostHog(): Promise<PostHog | null> {
  if (!isPostHogEnabled()) return Promise.resolve(null);
  loading ??= import("posthog-js")
    .then(({ default: posthog }) => {
      initClient(posthog);
      return posthog;
    })
    .catch((error) => {
      // 파일을 못 받았으면(끊김) 다음 호출 때 다시 시도
      loading = null;
      console.error("PostHog 불러오기 실패:", error);
      return null;
    });
  return loading;
}

/** PostHog가 준비되면 fn을 부른다(실패해도 화면은 그대로) */
export function withPostHog(fn: (posthog: PostHog) => void): void {
  void loadPostHog().then((posthog) => {
    if (!posthog) return;
    try {
      fn(posthog);
    } catch (error) {
      console.error("PostHog 호출 실패:", error);
    }
  });
}

/** 앱이 뜰 때 한 번: PostHog를 불러와 초기화 */
export function initPostHog(): void {
  withPostHog(() => {});
}

/** 로그인 토큰(JWT)의 회원 번호(sub). 토큰 확인은 서버가 하고 여기서는 읽기만 한다 */
function tokenSubject(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json.sub === "string" && json.sub ? json.sub : null;
  } catch {
    return null;
  }
}

/**
 * 로그인한 회원을 PostHog에서 사람 하나로 묶는다(앱·브라우저·기기가 달라도 같은 사람으로 센다).
 * 회원 번호만 보낸다(이름·전화번호·이메일은 보내지 않음, 처리방침 국외 이전 표의 "회원 식별값").
 * 로그아웃하면 묶음을 끊어 같은 기기를 다음에 쓰는 사람과 섞이지 않게 한다.
 * 토큰이 바뀌어도(다시 로그인·갱신) 같은 회원이면 다시 보내지 않는다.
 */
export function syncPostHogUser(accessToken: string | null): void {
  const userId = accessToken ? tokenSubject(accessToken) : null;
  withPostHog((posthog) => {
    if (userId) {
      if (posthog.get_distinct_id() !== userId) posthog.identify(userId, { role: "consumer" });
    } else if (posthog.get_property("$user_state") === "identified") {
      posthog.reset();
      // reset은 처음에 붙인 전역 속성까지 지운다. 다시 붙이지 않으면 화면을 새로 열 때까지의 기록에
      // 어느 웹·환경인지(app·environment)가 빠져 방문 집계에서 세지 못한다(2027-01-02 검토)
      posthog.register(SUPER_PROPERTIES);
    }
  });
}
