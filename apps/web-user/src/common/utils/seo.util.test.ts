import { describe, expect, it, vi } from "vitest";

import {
  CRAWL_DISALLOWED_PATHS,
  buildRobotsTxt,
  buildSitemapEntries,
  collectAllPages,
} from "./seo.util";

const BASE_URL = "https://picakes.com";

describe("buildRobotsTxt", () => {
  it("상용에서는 모든 크롤러를 허용하고 비공개 경로만 차단하고 sitemap을 알린다", () => {
    const lines = buildRobotsTxt({ isProduction: true, baseUrl: BASE_URL }).split("\n");

    expect(lines.slice(0, 2)).toEqual(["User-Agent: *", "Allow: /"]);
    expect(lines.filter((line) => line.startsWith("Disallow: "))).toEqual(
      CRAWL_DISALLOWED_PATHS.map((path) => `Disallow: ${path}`),
    );
    expect(lines).toContain("Sitemap: https://picakes.com/sitemap.xml");
    expect(lines.some((line) => line.startsWith("#"))).toBe(false);
  });

  it("사이트 주인을 확인하는 줄은 맨 아래에 그대로 넣는다", () => {
    const ownerLine = "#DaumWebMasterTool:0123abcd:AbCd+/==";
    const text = buildRobotsTxt({ isProduction: true, baseUrl: BASE_URL, ownerLine });

    expect(text.endsWith(`\n${ownerLine}\n`)).toBe(true);
    expect(text).toContain("Sitemap: https://picakes.com/sitemap.xml\n");
  });

  it("상용이 아니면 열어 두되(noindex 헤더를 읽게) sitemap과 확인 줄을 넣지 않는다", () => {
    const text = buildRobotsTxt({
      isProduction: false,
      baseUrl: BASE_URL,
      ownerLine: "#DaumWebMasterTool:0123abcd:AbCd+/==",
    });

    expect(text).toBe("User-Agent: *\nAllow: /\n");
  });

  it("공개 페이지(홈·상품·스토어)는 차단 목록에 없다", () => {
    expect(CRAWL_DISALLOWED_PATHS.some((path) => "/product/1".startsWith(path))).toBe(false);
    expect(CRAWL_DISALLOWED_PATHS.some((path) => "/store/1".startsWith(path))).toBe(false);
    expect(CRAWL_DISALLOWED_PATHS).not.toContain("/");
  });
});

describe("collectAllPages", () => {
  it("hasNext가 false가 될 때까지 모든 페이지를 모은다", async () => {
    const fetchPage = vi.fn(async (page: number) => ({
      data: [`item-${page}`],
      hasNext: page < 3,
    }));

    await expect(collectAllPages(fetchPage)).resolves.toEqual(["item-1", "item-2", "item-3"]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it("중간 페이지가 실패하면 그때까지 모은 것만 돌려준다", async () => {
    const fetchPage = vi.fn(async (page: number) =>
      page === 2 ? null : { data: [`item-${page}`], hasNext: true },
    );

    await expect(collectAllPages(fetchPage)).resolves.toEqual(["item-1"]);
  });

  it("최대 페이지 수를 넘겨서 호출하지 않는다", async () => {
    const fetchPage = vi.fn(async () => ({ data: ["x"], hasNext: true }));

    await collectAllPages(fetchPage, 4);
    expect(fetchPage).toHaveBeenCalledTimes(4);
  });
});

describe("buildSitemapEntries", () => {
  it("홈, 스토어, 상품 주소를 만든다", () => {
    const entries = buildSitemapEntries({
      baseUrl: BASE_URL,
      products: [{ id: "p1", updatedAt: "2026-10-01T00:00:00.000Z" }],
      stores: [{ id: "s1" }],
    });

    expect(entries.map((entry) => entry.url)).toEqual([
      "https://picakes.com",
      "https://picakes.com/store/s1",
      "https://picakes.com/product/p1",
    ]);
    expect(entries[2].lastModified).toEqual(new Date("2026-10-01T00:00:00.000Z"));
    expect(entries[1].lastModified).toBeUndefined();
  });

  it("날짜 형식이 올바르지 않으면 lastModified를 비워 둔다", () => {
    const entries = buildSitemapEntries({
      baseUrl: BASE_URL,
      products: [{ id: "p1", updatedAt: "not-a-date" }],
      stores: [],
    });

    expect(entries[1].lastModified).toBeUndefined();
  });

  it("케이크 디자인 상세 주소를 더한다", () => {
    const entries = buildSitemapEntries({
      baseUrl: BASE_URL,
      products: [],
      stores: [],
      designIds: ["bento"],
    });

    expect(entries.map((entry) => entry.url)).toEqual([
      "https://picakes.com",
      "https://picakes.com/design/bento",
    ]);
  });

  it("상품·스토어가 없어도 홈은 포함한다", () => {
    const entries = buildSitemapEntries({ baseUrl: BASE_URL, products: [], stores: [] });

    expect(entries).toHaveLength(1);
    expect(entries[0].url).toBe(BASE_URL);
  });
});
