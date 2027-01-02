import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";
import { isStagingOrProduction } from "@/apps/web-user/common/utils/environment.util";
import { scrubLinkToken } from "@/apps/web-user/common/utils/link-token.util";

/**
 * 오류를 살피는 데 쓰는 머리글만 남긴다. Next 서버 오류에는 들어온 머리글이 모두 붙는데, 쿠키에는 처음 들어온 주소(PostHog —
 * 견적 링크 열쇠가 글자를 바꿔 실림)가, Vercel 머리글에는 내부 토큰·접속 위치가 있다(12-23 독립 검토)
 */
const KEPT_REQUEST_HEADERS = new Set([
  "host",
  "user-agent",
  "content-type",
  "content-length",
  "accept-language",
  "origin",
  "referer",
]);

/** 견적 링크 열쇠가 오류 기록(주소·요청 주소)에 남지 않게(11-12 검토) */
function scrubEvent(event: ErrorEvent): ErrorEvent {
  const { request } = event;
  if (request) {
    delete request.cookies;
    // 보낸 내용에는 손님이 적은 글이 있다(AI 연결 /mcp의 케이크 설명 등)
    delete request.data;
    for (const name of Object.keys(request.headers ?? {})) {
      if (!KEPT_REQUEST_HEADERS.has(name.toLowerCase())) delete request.headers![name];
    }
    // 이 값은 앞에 주소와 "?"가 없어 그대로는 규칙(첫 칸, 채운 견적 요청서·예약 주소의 글)에 걸리지 않는다
    if (typeof request.query_string === "string") {
      const path = request.url?.split(/[?#]/)[0] ?? "";
      const scrubbed = scrubLinkToken(`${path}?${request.query_string}`);
      request.query_string = scrubbed.slice(scrubbed.indexOf("?") + 1);
    }
  }
  scrubTexts(event.request);
  // 앞 화면 주소(Referer)와 Next가 붙이는 요청 길에도 같은 것이 실린다(12-23 독립 검토)
  scrubTexts(event.request?.headers);
  for (const context of Object.values(event.contexts ?? {})) scrubTexts(context);
  if (event.transaction) event.transaction = scrubLinkToken(event.transaction);
  for (const b of event.breadcrumbs ?? []) scrubBreadcrumb(b);
  return event;
}

/** 글자 칸만 그 자리에서 지운다 */
function scrubTexts(target: object | undefined): void {
  if (!target) return;
  const record = target as Record<string, unknown>;
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === "string") record[key] = scrubLinkToken(value);
  }
}

function scrubBreadcrumb(b: Breadcrumb): Breadcrumb {
  if (b.message) b.message = scrubLinkToken(b.message);
  if (b.data) {
    // 서버가 바깥으로 부른 주소의 ? 뒤(카카오 검색의 좌표 등)는 url과 따로 실린다 — 통째로 뺀다
    delete b.data["http.query"];
    delete b.data["http.fragment"];
    for (const key of ["url", "from", "to"]) {
      const v = b.data[key];
      if (typeof v === "string") b.data[key] = scrubLinkToken(v);
    }
  }
  return b;
}

const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
const NODE_ENV = process.env.NEXT_PUBLIC_NODE_ENV ?? "development";

/**
 * Sentry 전송 활성화 여부
 * - 개발 환경: 비활성화
 * - 검증(staging)/상용(production): DSN이 있을 때만 활성화
 * (백엔드 Sentry 정책과 동일)
 */
export function isSentryEnabled(): boolean {
  return isStagingOrProduction(NODE_ENV) && !!SENTRY_DSN;
}

/** 공통 Sentry 초기화 옵션 (client / server / edge 공용) */
export const sentryInitOptions = {
  dsn: SENTRY_DSN,
  environment: NODE_ENV,
  // 트랜잭션 비활성화 (에러만 전송하여 비용 절감) — 백엔드와 동일
  tracesSampleRate: 0,
  // 기본 PII 수집 비활성화 (개인정보 보호) — 백엔드와 동일
  sendDefaultPii: false,
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
};
