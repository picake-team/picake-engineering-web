import { describe, expect, it } from "vitest";
import type { ErrorEvent } from "@sentry/react";
import { sentryInitOptions } from "@/apps/web-seller/common/config/sentry.config";
import { scrubAuthQuery } from "@/apps/web-seller/common/utils/scrub-query.util";

describe("Sentry 주소 가리기 — 소셜 로그인 콜백", () => {
  it("code·state·registerToken 값을 가리고 나머지는 그대로 둔다", () => {
    expect(scrubAuthQuery("https://seller.picakes.com/auth/login/naver?code=abc&state=0f9e")).toBe(
      "https://seller.picakes.com/auth/login/naver?code=[token]&state=[token]",
    );
    expect(scrubAuthQuery("/auth/register?registerToken=eyJ.a.b&x=1")).toBe(
      "/auth/register?registerToken=[token]&x=1",
    );
    // 애플 콜백은 애플이 준 실명(appleName)이 주소에 실린다(11-26)
    expect(
      scrubAuthQuery(
        "https://seller.picakes.com/auth/login/apple?code=c1&state=s1&appleName=홍길동",
      ),
    ).toBe(
      "https://seller.picakes.com/auth/login/apple?code=[token]&state=[token]&appleName=[token]",
    );
    expect(scrubAuthQuery("https://seller.picakes.com/orders?status=PAID")).toBe(
      "https://seller.picakes.com/orders?status=PAID",
    );
    // 주문 찾기에 친 손님 이름·번호(12-23)
    expect(scrubAuthQuery("/stores/1/orders?tab=todo&q=홍길동")).toBe(
      "/stores/1/orders?tab=todo&q=[token]",
    );
    expect(scrubAuthQuery("/v1/seller/orders?storeId=1&keyword=01012345678&page=1")).toBe(
      "/v1/seller/orders?storeId=1&keyword=[token]&page=1",
    );
  });
});

describe("Sentry 오류 기록 — 앞 화면 주소·요청 길", () => {
  it("Referer와 contexts에 실린 것도 가린다(12-23 독립 검토)", () => {
    const event = sentryInitOptions.beforeSend({
      type: undefined,
      request: {
        url: "https://seller.picakes.com/stores/1/orders?q=홍길동",
        headers: { Referer: "https://picakes.com/q/AbC_d-123456789012", "User-Agent": "x" },
      },
      contexts: { nextjs: { request_path: "/q/AbC_d-123456789012" }, device: { memory: 1 } },
      breadcrumbs: [{ data: { from: "/stores/1/orders?q=홍길동", to: "/stores/1" } }],
    } as unknown as ErrorEvent);
    const text = JSON.stringify(event);
    expect(text).not.toContain("홍길동");
    expect(text).not.toContain("AbC_d-123456789012");
    expect(event.request?.headers?.["User-Agent"]).toBe("x");
  });
});
