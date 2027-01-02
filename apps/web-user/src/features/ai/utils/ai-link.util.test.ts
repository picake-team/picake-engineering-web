import { describe, expect, it } from "vitest";
import { aiClientOf } from "@/apps/web-user/features/ai/utils/ai-client.util";
import { aiLinks, readableUrl } from "@/apps/web-user/features/ai/utils/ai-link.util";
import { isOverCallLimit } from "@/apps/web-user/features/ai/utils/call-limit.util";

describe("readableUrl", () => {
  it("한글은 글자 그대로, 주소를 끊거나 뜻이 바뀌는 글자는 그대로 둔다", () => {
    const text = "하트 케이크 (분홍) & 초 3개, 100% #1 ㅋㅋ 🎂";
    const url = `https://picakes.com/quote/new?${new URLSearchParams({ q: text, note: "가" })}`;
    const readable = readableUrl(url);
    expect(readable).toContain("q=하트+케이크+%28분홍%29+%26+초+3개%2C+100%25+%231+");
    expect(readable).not.toMatch(/[\s()#"<>]/);
    // 손님 브라우저가 읽으면 처음 글과 같다
    expect(new URL(readable).searchParams.get("q")).toBe(text);
    expect(new URL(readable).searchParams.get("note")).toBe("가");
  });
});

describe("aiLinks", () => {
  it("어느 AI가 준 주소인지 남긴다", () => {
    const links = aiLinks("claude");
    expect(links.cake("p1")).toMatch(/\/product\/p1\?entry_point=ai&utm_source=claude$/);
    expect(links.shop("s1")).toMatch(/\/store\/s1\?utm_source=claude$/);
    expect(links.design("d1")).toMatch(/\/design\/d1\?utm_source=claude$/);
  });
});

describe("aiClientOf", () => {
  it.each([
    ["Claude-User", "claude"],
    ["python-httpx/0.28 anthropic", "claude"],
    ["openai-mcp/1.0.0", "chatgpt"],
    ["PlayMCP/1.0", "playmcp"],
    ["meta-externalagent/1.1", "muse"],
    ["node", "ai"],
    [null, "ai"],
  ])("%s → %s", (userAgent, client) => {
    expect(aiClientOf(userAgent)).toBe(client);
  });
});

describe("isOverCallLimit", () => {
  it("한 곳에서 1분에 50번까지, 1분이 지나면 다시 센다", () => {
    const calls = Array.from({ length: 51 }, () => isOverCallLimit("1.1.1.1", 1000));
    expect(calls.filter(Boolean)).toHaveLength(1);
    expect(isOverCallLimit("2.2.2.2", 1000)).toBe(false);
    expect(isOverCallLimit("1.1.1.1", 61_001)).toBe(false);
  });
});
