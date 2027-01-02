/**
 * MCP를 부른 곳. 링크의 utm_source와 이용 기록에 쓴다 — hq 매일 방문 리포트(visits.js AI_FROM)가 이 이름으로
 * "들어온 길"을 센다. 모르는 곳은 "ai"
 */
const CLIENTS: readonly (readonly [source: string, userAgent: RegExp])[] = [
  ["claude", /claude|anthropic/i],
  ["chatgpt", /openai|chatgpt/i],
  ["playmcp", /playmcp|kakao/i],
  ["muse", /muse|meta-|facebook/i],
  ["perplexity", /perplexity/i],
  ["grok", /grok|xai/i],
];

export const UNKNOWN_CLIENT = "ai";

export function aiClientOf(userAgent: string | null | undefined): string {
  return CLIENTS.find(([, pattern]) => pattern.test(userAgent ?? ""))?.[0] ?? UNKNOWN_CLIENT;
}

/** 부른 AI와 그 서버 주소(주소는 짧은 시간에 너무 많이 부르는지 셀 때만 쓴다) */
export const aiCallerOf = ({ headers }: Request) => ({
  client: aiClientOf(headers.get("user-agent")),
  address: headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown",
});
