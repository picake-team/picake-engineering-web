import { after } from "next/server";
import type { AnalyticsEventMap } from "@/apps/web-user/common/types/analytics.type";

const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com";

/**
 * AI가 도구를 부른 것을 PostHog에 남긴다: 어느 AI가 어떤 도구를 불렀고 됐는지만. 손님이 물은 말은 남기지 않는다.
 * app이 "ai"라 손님 방문을 세는 곳(hq 매일 방문 리포트·데이터 리포트)에 섞이지 않는다.
 * 답을 보낸 뒤에 보내서 AI를 기다리게 하지 않는다
 */
export function recordToolCall(properties: AnalyticsEventMap["request_ai_tool"]): void {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return;
  const body = JSON.stringify({
    api_key: key,
    event: "request_ai_tool",
    distinct_id: `ai:${properties.client}`,
    properties: {
      ...properties,
      app: "ai",
      environment: process.env.NEXT_PUBLIC_NODE_ENV ?? "development",
      // 사람을 만들지 않는다(AI 한 곳이 손님 한 명으로 세이지 않게)
      $process_person_profile: false,
    },
  });
  after(async () => {
    try {
      const headers = { "Content-Type": "application/json" };
      await fetch(`${POSTHOG_HOST}/i/v0/e/`, { method: "POST", headers, body });
    } catch {
      // 기록이 안 돼도 AI의 답에는 영향이 없다
    }
  });
}
