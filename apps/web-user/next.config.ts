import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

/** 정보 사이트 소개 페이지 주소. 검증 환경은 검증용 정보 사이트로 보낸다 (web-info의 SITE_BASE_URL과 같은 규칙) */
const PARTNER_ABOUT_URL =
  process.env.NEXT_PUBLIC_NODE_ENV === "production"
    ? "https://info.picakes.com/seller/about"
    : "https://info-staging.picakes.com/seller/about";

/**
 * 상용이 아니면(검증·개발) 모든 응답에 "검색에 싣지 마" 표시를 단다.
 * robots.txt로 막기만 하면 구글이 이 표시를 읽지 못해 예전에 모은 테스트 가게가 검색에 남는다(2026-11-17 staging 테스트 가게 노출).
 * 그래서 robots.txt는 열어 두고(src/common/utils/seo.util.ts) 이 헤더로 뺀다.
 */
const NOINDEX_HEADERS =
  process.env.NEXT_PUBLIC_NODE_ENV === "production"
    ? []
    : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

/**
 * AI 앱이 로그인 방법을 알아내는 주소(기획 I-110, OAuth RFC 9728·8414). 글은 서버가 만들고 여기서는 넘기기만 한다.
 * AI에는 `picakes.com/mcp`가 주소라, 이 글도 같은 주소 아래에 있어야 한다
 */
const AI_LOGIN_API =
  process.env.NEXT_PUBLIC_API_DOMAIN &&
  `${process.env.NEXT_PUBLIC_API_DOMAIN}/v1/ai/consumer/oauth`;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `next dev`가 앱 폴더에 AGENTS.md를 만들지 않게 한다(Next 16 기본값. 이 레포의 AI 규칙은 CLAUDE.md)
  agentRules: false,
  async headers() {
    // 보안 헤더: 다른 사이트가 이 화면을 틀(iframe)에 넣어 누르게 하는 것을 막고, 파일 종류를 추측하지 않게 한다(2026-11-12 전체 검토)
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          ...NOINDEX_HEADERS,
        ],
      },
    ];
  },
  experimental: {
    agentUpgrade: false, // agentRules와 같은 이유. 보안 공지는 GitHub Dependabot 알림으로 받는다
    optimizePackageImports: ["swiper", "lucide-react"],
    /**
     * 클라이언트 라우터 캐시 유지 시간(초).
     * Next 15부터 기본값이 dynamic 0이라 탭 이동·뒤로가기마다 서버 왕복이 발생해
     * 웹뷰에서 페이지 전환이 느리게 느껴짐 — 최근 방문 페이지는 캐시로 즉시 복원.
     * (페이지 데이터 신선도는 TanStack Query staleTime이 별도로 관리)
     */
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  env: {
    /** GitHub Actions 빌드 커밋 SHA를 클라이언트에 주입합니다. */
    NEXT_PUBLIC_GITHUB_SHA: process.env.GITHUB_SHA ?? "",
  },
  async rewrites() {
    if (!AI_LOGIN_API) return [];
    return [
      {
        source: "/.well-known/oauth-protected-resource/:path(mcp)?",
        destination: `${AI_LOGIN_API}/resource-metadata`,
      },
      {
        source: "/.well-known/oauth-authorization-server",
        destination: `${AI_LOGIN_API}/server-metadata`,
      },
    ];
  },
  async redirects() {
    return [
      // 사장님 입점 소개 페이지는 정보 사이트(web-info)로 옮겼다(2026-10-27). 게이트(`/partner`)의 "소개페이지 바로가기"와
      // 이미 공유된 링크가 계속 동작하도록 남겨 둔다. 2주 동안 문제가 없어 2026-11-10 영구(308)로 올렸다.
      { source: "/partner/about", destination: PARTNER_ABOUT_URL, permanent: true },
      // 입점 안내 QR(`/partner`)은 사장님 소개로 바로 보낸다(2026-11-25 운영자 — 소개 첫 화면에 입점 신청·앱 받기가 다 있어
      // 버튼 둘만 있던 중간 화면을 없앰). 인쇄한 QR은 이 주소 그대로 두고, 목적지를 바꿀 수 있게 임시(307)로 둔다.
      // utm_source=partner_gate로 hq 매일 방문 리포트·데이터 리포트가 "입점 게이트(QR)"로 센다.
      {
        source: "/partner",
        destination: `${PARTNER_ABOUT_URL}?utm_source=partner_gate&utm_medium=offline&utm_campaign=qr`,
        permanent: false,
      },
      // 옛 채팅을 숨기던 /chat → / 돌려보내기는 새 채팅(기획 I-11)에서 지웠다. 채팅이 닫혀 있으면 화면이 "준비 중"을 보여 준다
    ];
  },
  images: {
    /**
     * Vercel 사진 변환을 쓰지 않는다(2026-12-02 운영자 — CDN을 이미 쓰고 있어서). `<Image>`는 `/_next/image` 대신
     * 원본 주소(CDN static*.picakes.com·이 앱의 public/)를 그대로 쓴다. 화면에 보일 때 받기·자리 잡기·`fill`은 그대로다.
     * 무료 변환 한도(30일 5,000회)를 넘으면 캐시에 없는 크기가 402로 안 보였다(11-30 상용 430 폭 디자인 탭 66장·배너).
     * 그래서 사진은 처음부터 작아야 한다:
     * - 올린 사진: 서버가 저장 전에 긴 변 1600px로 줄인다(backend `modules/upload/utils/image-shrink.util.ts`)
     * - 이 앱에 넣는 사진: 넣을 때 줄여 넣는다(디자인 목록 `-s` 320×480, 홈 동네 240px 등 — docs/web-user/손님 앱 디자인 기준.md)
     */
    unoptimized: true,
  },
  turbopack: {
    rules: {
      // SVG를 React 컴포넌트로 import하기 위한 설정
      "*.svg": { loaders: ["@svgr/webpack"], as: "*.js" },
    },
  },
};

export default withSentryConfig(nextConfig, {
  // 빌드 로그 최소화 및 Sentry 텔레메트리 비활성화
  silent: true,
  telemetry: false,
  // 번들에서 Sentry 디버그 로그 제거 (번들 크기 최적화)
  disableLogger: true,
  // 쓰지 않는 기능 코드를 번들에서 뺀다(성능 추적은 tracesSampleRate 0으로 끔, 화면 녹화는 PostHog로 함)
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
    excludeTracing: true,
    excludeReplayIframe: true,
    excludeReplayShadowDom: true,
    excludeReplayWorker: true,
  },
  // 소스맵 업로드 비활성화 (auth token 불필요) — 필요 시 추후 활성화
  sourcemaps: { disable: true },
});
