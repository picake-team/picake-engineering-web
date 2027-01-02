import type { ErrorEvent } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";
import { sentryInitOptions } from "@/apps/web-user/common/config/sentry.config";

const send = (event: object) => sentryInitOptions.beforeSend(event as unknown as ErrorEvent);

describe("sentryInitOptions.beforeSend — 서버 오류의 요청 정보(12-23)", () => {
  it("살피는 데 쓰는 머리글만 남기고 쿠키는 보내지 않는다", () => {
    const { request } = send({
      request: {
        url: "https://picakes.com/q/AbC_d-123456789012",
        cookies: { ph_x_posthog: '{"u":"https://picakes.com/q/AbC_d-123456789012"}' },
        headers: {
          cookie:
            "ph_x_posthog=%7B%22u%22%3A%22https%3A%2F%2Fpicakes.com%2Fq%2FAbC_d-123456789012%22%7D",
          "x-vercel-oidc-token": "내부 토큰",
          "x-vercel-ip-latitude": "37.5",
          "user-agent": "Mozilla/5.0",
          referer: "https://picakes.com/q/AbC_d-123456789012",
        },
      },
    });
    expect(request).toEqual({
      url: "https://picakes.com/q/[token]",
      headers: { "user-agent": "Mozilla/5.0", referer: "https://picakes.com/q/[token]" },
    });
  });

  it("query_string은 첫 칸까지 지우고 나머지는 그대로 둔다", () => {
    const query = (query_string: string) =>
      send({ request: { query_string } }).request?.query_string;
    expect(query("code=비밀&state=비밀&utm_source=insta")).toBe(
      "code=[token]&state=[token]&utm_source=insta",
    );
    expect(query("latitude=37.545&longitude=127.056")).toBe("latitude=[좌표]&longitude=[좌표]");
    expect(query("q=케이크")).toBe("q=케이크");
  });

  it("채운 견적 요청서 주소의 손님 글과, 보낸 내용(AI 연결 /mcp)은 남기지 않는다", () => {
    const { request } = send({
      request: {
        url: "https://picakes.com/quote/new",
        query_string: `entry=AI&q=${encodeURIComponent("지수야 생일 축하해")}&size=NO1`,
        data: '{"params":{"arguments":{"description":"지수야 생일 축하해"}}}',
      },
    });
    expect(request).toEqual({
      url: "https://picakes.com/quote/new",
      query_string: "entry=AI&q=[글]&size=NO1",
    });
  });

  it("바깥으로 부른 요청 기록은 ? 뒤를 뺀다", () => {
    const { breadcrumbs } = send({
      breadcrumbs: [
        {
          category: "http",
          data: {
            url: "https://dapi.kakao.com/v2/local/geo/coord2regioncode.json",
            "http.query": "?x=127.056&y=37.545",
            status_code: 500,
          },
        },
      ],
    });
    expect(breadcrumbs?.[0].data).toEqual({
      url: "https://dapi.kakao.com/v2/local/geo/coord2regioncode.json",
      status_code: 500,
    });
  });

  it("요청 정보가 없는 오류도 그대로 지나간다", () => {
    expect(send({ message: "x" })).toEqual({ message: "x" });
  });
});
