import type { MetadataRoute } from "next";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";

/** 검색엔진·AI 크롤러가 수집하지 않아야 하는 경로 (로그인 필요·내부용·API) */
export const CRAWL_DISALLOWED_PATHS = [
  "/api/",
  "/alarm",
  "/auth",
  "/chat",
  "/mypage",
  "/order",
  "/reservation",
  "/saved",
];

/** sitemap 한 번에 모으는 목록 API 페이지 크기·최대 페이지 수 (최대 5,000건) */
export const SITEMAP_PAGE_SIZE = 100;
export const SITEMAP_MAX_PAGES = 50;

interface BuildRobotsTxtInput {
  isProduction: boolean;
  baseUrl: string;
  /** 사이트 주인을 확인하는 줄(다음 웹마스터도구). 맨 아래에 그대로 넣는다 */
  ownerLine?: string;
}

/**
 * robots.txt 글
 * - 상용: 모든 크롤러(AI 크롤러 포함) 허용, 비공개 경로만 차단하고 sitemap 안내
 * - 그 외(검증·개발): 열어 두고 sitemap은 알리지 않는다. 검색에서 빼는 일은 next.config.ts의
 *   X-Robots-Tag: noindex 헤더가 한다. robots.txt로 막으면 구글이 그 헤더를 읽지 못해
 *   예전에 모은 테스트 가게가 검색에 계속 남는다(2026-11-17 staging 테스트 가게 노출)
 *
 * 글로 직접 만드는 까닭: Next의 robots.ts는 `#`로 시작하는 줄을 쓰지 못하는데,
 * 다음 웹마스터도구는 맨 아래의 그 줄로 사이트 주인을 확인한다.
 */
export function buildRobotsTxt({ isProduction, baseUrl, ownerLine }: BuildRobotsTxtInput): string {
  if (!isProduction) {
    return "User-Agent: *\nAllow: /\n";
  }

  const lines = [
    "User-Agent: *",
    "Allow: /",
    ...CRAWL_DISALLOWED_PATHS.map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${baseUrl}/sitemap.xml`,
  ];
  if (ownerLine) lines.push("", ownerLine);

  return `${lines.join("\n")}\n`;
}

export interface SitemapSourceItem {
  id: string;
  updatedAt?: string | Date;
}

export interface SitemapPage<T> {
  data: T[];
  hasNext: boolean;
}

/**
 * 페이지네이션 목록을 끝까지(또는 maxPages까지) 모은다.
 * 한 페이지라도 실패(null)하면 거기서 멈추고 지금까지 모은 것만 돌려준다 —
 * 백엔드 일시 오류로 sitemap 전체가 실패하는 것보다 부분 목록이 낫다.
 */
export async function collectAllPages<T>(
  fetchPage: (page: number) => Promise<SitemapPage<T> | null>,
  maxPages: number = SITEMAP_MAX_PAGES,
): Promise<T[]> {
  const items: T[] = [];

  for (let page = 1; page <= maxPages; page += 1) {
    const result = await fetchPage(page);
    if (!result) break;

    items.push(...result.data);
    if (!result.hasNext) break;
  }

  return items;
}

function toLastModified(updatedAt: SitemapSourceItem["updatedAt"]): Date | undefined {
  if (!updatedAt) return undefined;

  const date = new Date(updatedAt);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

interface BuildSitemapInput {
  baseUrl: string;
  products: SitemapSourceItem[];
  stores: SitemapSourceItem[];
  /** 케이크 디자인 상세(기획 I-112, 앱에 넣어 둔 디자인이라 서버를 부르지 않음) */
  designIds?: string[];
}

/** 홈 + 상품 상세 + 스토어 상세 주소 목록 (id만 사용 — 목록 응답의 다른 필드는 쓰지 않음) */
export function buildSitemapEntries({
  baseUrl,
  products,
  stores,
  designIds = [],
}: BuildSitemapInput): MetadataRoute.Sitemap {
  return [
    { url: baseUrl, changeFrequency: "daily", priority: 1 },
    ...stores.map((store) => ({
      url: `${baseUrl}${PATHS.STORE.DETAIL(store.id)}`,
      lastModified: toLastModified(store.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...products.map((product) => ({
      url: `${baseUrl}${PATHS.PRODUCT.DETAIL(product.id)}`,
      lastModified: toLastModified(product.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...designIds.map((id) => ({
      url: `${baseUrl}/design/${id}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
