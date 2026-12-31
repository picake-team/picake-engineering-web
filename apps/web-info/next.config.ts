import type { NextConfig } from "next";

/**
 * 상용이 아니면(검증·개발) 모든 응답에 "검색에 싣지 마" 표시를 단다(web-user와 같은 규칙).
 * robots.txt로 막기만 하면 구글이 이 표시를 읽지 못해 검증 사이트가 검색에 남으므로 robots.txt는 열어 둔다(src/app/robots.ts).
 */
const NOINDEX_HEADERS =
  process.env.NEXT_PUBLIC_NODE_ENV === "production"
    ? []
    : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `next dev`가 앱 폴더에 AGENTS.md를 만들지 않게 한다(Next 16 기본값. 이 레포의 AI 규칙은 CLAUDE.md)
  agentRules: false,
  experimental: {
    agentUpgrade: false, // agentRules와 같은 이유. 보안 공지는 GitHub Dependabot 알림으로 받는다
  },
  // 첫 주소(info.picakes.com)는 손님 소개 페이지(src/app/page.tsx, 2026-11-20)다. 그 전에는 페이지가 없어
  // 사장님 소개를 그대로 보여 주는 rewrite를 두었다(네이버 서치어드바이저 소유 확인이 첫 주소 404로 막혀서, 2026-11-14).
  // 네이버 확인 태그는 layout의 metadata.verification이라 첫 주소에도 그대로 있다.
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
      {
        // 사용법 영상: 주소에 ?v=를 붙여 바꿀 때마다 새 주소가 되므로 오래 둔다(다시 온 사장님이 영상마다 확인 요청을 보내지 않게).
        // 파일을 바꾸면 페이지의 VIDEO 주소 ?v=를 꼭 올린다(docs/web-info/README.md "사용법 영상")
        source: "/videos/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  env: {
    /** GitHub Actions 빌드 커밋 SHA를 클라이언트에 주입합니다. */
    NEXT_PUBLIC_GITHUB_SHA: process.env.GITHUB_SHA ?? "",
  },
  images: {
    // Vercel 사진 변환을 쓰지 않는다(2026-12-02 운영자, web-user와 같음). 사진은 넣을 때 줄여 넣는다(docs/web-info/README.md "사진")
    unoptimized: true,
  },
  turbopack: {
    rules: {
      // SVG를 React 컴포넌트로 import하기 위한 설정
      "*.svg": { loaders: ["@svgr/webpack"], as: "*.js" },
    },
  },
};

export default nextConfig;
