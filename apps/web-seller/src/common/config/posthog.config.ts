import { tokenAccount } from "@/apps/web-seller/common/utils/page-account.util";
import type { CaptureResult, PostHog } from "posthog-js";
import { isActAsMode } from "@/apps/web-seller/common/utils/act-as.util";
import { scrubAuthQuery } from "@/apps/web-seller/common/utils/scrub-query.util";
import { isSyntheticBrowser } from "@/apps/web-seller/common/utils/synthetic-traffic.util";

const POSTHOG_KEY = import.meta.env.VITE_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = import.meta.env.VITE_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
const NODE_ENV = import.meta.env.VITE_PUBLIC_NODE_ENV || "development";

/** PostHog 이벤트를 앱/환경별로 구분하기 위한 전역 속성 */
const SUPER_PROPERTIES = {
  app: "web-seller",
  environment: NODE_ENV,
};

/**
 * $current_url/$referrer 쿼리스트링에 남을 수 있는 민감정보 파라미터.
 * web-user의 소셜 로그인 콜백에서 실제로 관측된 키들과 동일한 패턴을 방어적으로 적용.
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
  "iss",
  "scope",
  "authuser",
  // 주문 찾기에 친 손님 이름·전화번호(주소 ?q=, 요청 keyword=) — 처리방침 "입력값은 기록하지 않음"(12-23 검토)
  "q",
  "keyword",
];

function sanitizeUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    // /auth/* 는 OAuth 콜백·가입 플로우라 쿼리스트링 자체가 필요 없음 — 전부 제거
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

/** 주소에서만 지운다(그 밖의 글자는 그대로) */
function sanitizeText(value: string): string {
  return scrubAuthQuery(/^https?:\/\//.test(value) ? sanitizeUrl(value) : value);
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
 * 앱 버전이 다 사라진 뒤라서(2026-11-28~, 손님 웹과 같음). 앱의 UA는 고정값이라 `$os_version`으로는 알 수 없다.
 * `surface`는 붙이지 않는다 — 판매자 이벤트는 저마다 app/mobile_web/pc를 넣는다(sellerSurface).
 */
export function appVersionProperties(app: Window["PicakeApp"]): Record<string, string> {
  if (!app) return {};
  const properties: Record<string, string> = {};
  if (app.version) properties.app_version = app.version;
  if (app.build) properties.app_build = app.build;
  if (app.platform) properties.app_platform = app.platform;
  return properties;
}

/** 전송 직전의 모든 이벤트에서 $current_url/$referrer에 남은 민감정보를 제거하고, 앱 안이면 앱 버전을 붙입니다. */
export function sanitizeEvent(event: CaptureResult | null): CaptureResult | null {
  if (!event?.properties) return event;
  Object.assign(
    event.properties,
    appVersionProperties(typeof window !== "undefined" ? window.PicakeApp : undefined),
  );
  sanitizeAllText(event);
  return event;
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
    // 로그인 화면에서 앱을 열면 처음부터 녹화하지 않는다. 화면을 옮길 때 켜고 끄는 일은
    // PostHogPageView가 isReplayBlockedPath로 맡는다(전에는 열자마자 잠깐 녹화된 뒤 꺼졌다)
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
        name: request.name ? sanitizeText(request.name) : request.name,
      }),
    },
    loaded: (ph) => {
      ph.register(SUPER_PROPERTIES);
    },
  });
}

/**
 * 화면 녹화(세션 리플레이)를 하지 않는 주소.
 * - /auth/*: 로그인·가입·OAuth 콜백이라 휴대폰 번호·이메일이 화면에 보인다
 * - /stores/:id/chats·/stores/:id/chats/*: 채팅 목록·방. 말풍선만 가려서 손님 닉네임·주문 카드(주문번호·픽업 날짜)가 남았다(11-18 검토, 손님 앱 F-66과 같게)
 * startSessionRecording()은 disable_session_recording 설정을 덮어쓰므로 화면을 옮길 때마다 이 함수로 판단한다.
 */
export function isReplayBlockedPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname.startsWith("/auth") || /^\/stores\/[^/]+\/chats(\/|$)/.test(pathname);
}

/**
 * PostHog를 켰는지(키가 있을 때만).
 * 운영자 대신 입력 중인 탭(기획 I-41)은 켜지 않는다 — 운영자 행동이 사장님 행동으로 잡혀
 * "사장님이 직접 입력한 수"가 망가지고, 사장님 회원 번호로 묶이기 때문이다(들어오기 주소부터 끈다)
 * 브라우저 자동화·Lighthouse 같은 합성 접속도 켜지 않는다(손님 웹과 같게, synthetic-traffic.util)
 */
function isPostHogEnabled(): boolean {
  return typeof window !== "undefined" && !!POSTHOG_KEY && !isActAsMode() && !isSyntheticBrowser();
}

/**
 * PostHog는 처음 쓸 때 따로 불러온다(첫 화면 파일에서 빼서 화면이 먼저 뜨게 — 압축 약 50KB).
 * 불러오기 전에 부른 일(페이지뷰·이벤트·회원 묶기)은 부른 순서대로 불러온 뒤 한다.
 * 키가 없으면 아무것도 불러오지 않는다.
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

/**
 * 로그인한 회원을 PostHog에서 사람 하나로 묶는다(앱·브라우저·기기가 달라도 같은 사람으로 센다).
 * 회원 번호만 보낸다(이름·전화번호·이메일은 보내지 않음, 처리방침 국외 이전 표의 "회원 식별값").
 * 로그아웃하면 묶음을 끊어 같은 기기를 다음에 쓰는 사람과 섞이지 않게 한다.
 * 토큰이 바뀌어도(다시 로그인·갱신) 같은 회원이면 다시 보내지 않는다.
 */
export function syncPostHogUser(accessToken: string | null): void {
  const userId = accessToken ? tokenAccount(accessToken) : null;
  withPostHog((posthog) => {
    if (userId) {
      if (posthog.get_distinct_id() !== userId) posthog.identify(userId, { role: "seller" });
    } else if (posthog.get_property("$user_state") === "identified") {
      posthog.reset();
      // reset은 처음에 붙인 전역 속성까지 지운다. 다시 붙이지 않으면 화면을 새로 열 때까지의 기록에
      // 어느 웹·환경인지(app·environment)가 빠져 방문 집계에서 세지 못한다(2027-01-02 검토)
      posthog.register(SUPER_PROPERTIES);
    }
  });
}
