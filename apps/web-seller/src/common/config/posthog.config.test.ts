import type { CaptureResult } from "posthog-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isReplayBlockedPath, sanitizeEvent } from "@/apps/web-seller/common/config/posthog.config";

describe("isReplayBlockedPath", () => {
  it("로그인·가입·OAuth 콜백(/auth)은 녹화하지 않는다", () => {
    expect(isReplayBlockedPath("/auth/login")).toBe(true);
    expect(isReplayBlockedPath("/auth/login/google")).toBe(true);
  });

  it("채팅 목록·방은 녹화하지 않는다", () => {
    expect(isReplayBlockedPath("/stores/1/chats")).toBe(true);
    expect(isReplayBlockedPath("/stores/1/chats/t-1")).toBe(true);
    expect(isReplayBlockedPath("/stores/1/chats/order/o-1")).toBe(true);
    expect(isReplayBlockedPath("/stores/1/chatsx")).toBe(false);
  });

  it("그 밖의 화면은 녹화한다", () => {
    expect(isReplayBlockedPath("/")).toBe(false);
    expect(isReplayBlockedPath("/stores/1/orders/2")).toBe(false);
    expect(isReplayBlockedPath(null)).toBe(false);
  });
});

describe("sanitizeEvent — 앱 버전", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function send(properties: Record<string, unknown>) {
    return sanitizeEvent({ uuid: "u", event: "x", properties } as CaptureResult)!.properties;
  }

  it("앱 안이면 앱이 알려 준 버전·빌드·OS를 붙이고, 이벤트가 넣은 surface는 그대로 둔다", () => {
    vi.stubGlobal("window", {
      PicakeApp: { app: "seller", platform: "android", version: "1.0.0", build: "1" },
    });
    expect(send({ surface: "app" })).toEqual({
      surface: "app",
      app_version: "1.0.0",
      app_build: "1",
      app_platform: "android",
    });
  });

  it("브라우저(휴대폰·PC)면 앱 버전 속성이 없다", () => {
    vi.stubGlobal("window", {});
    expect(send({ surface: "pc" })).toEqual({ surface: "pc" });
  });
});

// 12-23 검토: posthog-js는 $current_url 말고도 처음 들어온 주소를 모든 이벤트와 사람 속성에 붙인다
describe("sanitizeEvent — 주문 찾기에 친 손님 이름·번호", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("주소가 어디에 실리든 찾은 말을 지운다", () => {
    vi.stubGlobal("window", {});
    const url = "https://seller.picakes.com/stores/1/orders?tab=todo&q=%ED%99%8D%EA%B8%B8%EB%8F%99";
    const clean = "https://seller.picakes.com/stores/1/orders?tab=todo";
    const event = sanitizeEvent({
      uuid: "u",
      event: "$pageview",
      properties: {
        token: "phc_x",
        $current_url: url,
        $session_entry_url: url,
        $elements: [{ attr__href: url, nth_child: 2 }],
        count: 3,
      },
      $set_once: { $initial_current_url: url },
    } as unknown as CaptureResult)!;
    expect(event.properties).toEqual({
      token: "phc_x",
      $current_url: clean,
      $session_entry_url: clean,
      $elements: [{ attr__href: clean, nth_child: 2 }],
      count: 3,
    });
    expect(event.$set_once).toEqual({ $initial_current_url: clean });
  });

  it("녹화 조각은 훑지 않는다(크고, 주소는 녹화 설정이 따로 지운다)", () => {
    vi.stubGlobal("window", {});
    const data = [{ type: 3, data: { text: "?q=1" } }];
    const event = sanitizeEvent({
      uuid: "u",
      event: "$snapshot",
      properties: { $snapshot_data: data },
    } as unknown as CaptureResult)!;
    expect(event.properties.$snapshot_data).toBe(data);
  });
});
