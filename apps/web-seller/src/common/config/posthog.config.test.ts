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

  it("녹화 조각의 내용은 훑지 않고(크고, 주소는 녹화 설정이 따로 지운다), 같이 실린 사람 속성은 지운다", () => {
    vi.stubGlobal("window", {});
    const data = [{ type: 3, data: { text: "?q=1" } }];
    const event = sanitizeEvent({
      uuid: "u",
      event: "$snapshot",
      properties: { $snapshot_data: data },
      $set_once: { $initial_current_url: "https://picakes.com/q/AbC_d-123456789012" },
    } as unknown as CaptureResult)!;
    expect(event.properties.$snapshot_data).toBe(data);
    expect(event.$set_once).toEqual({ $initial_current_url: "https://picakes.com/q/[token]" });
  });
});

// 12-23 독립 검토: 처음 들어온 주소를 세 웹이 쿠키로 나눠 써서, 견적 링크로 온 사장님은 여기 이벤트에도 열쇠가 실린다
describe("sanitizeEvent — 다른 웹에서 온 주소·자동 수집·열지도", () => {
  const send = (properties: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    sanitizeEvent({ uuid: "u", event: "$x", properties, ...extra } as unknown as CaptureResult)!;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("손님 웹 견적 링크 열쇠를 주소·길·사람 속성에서 지운다", () => {
    vi.stubGlobal("window", {});
    const event = send(
      {
        $session_entry_url: "https://picakes.com/q/AbC_d-123456789012?utm_source=dm",
        $session_entry_pathname: "/q/AbC_d-123456789012",
      },
      {
        $set_once: {
          $initial_current_url: "https://picakes.com/q/AbC_d-123456789012",
          $initial_pathname: "/q/AbC_d-123456789012",
        },
      },
    );
    expect(JSON.stringify(event)).not.toContain("AbC_d-123456789012");
    // 어디서 왔는지(utm)는 남는다
    expect(event.properties.$session_entry_url).toBe("https://picakes.com/q/[token]?utm_source=dm");
  });

  it("자동 수집의 요소 글은 이름만 지우고 나머지는 그대로", () => {
    vi.stubGlobal("window", {});
    const chain = (q: string) =>
      `a.absolute:href="/stores/1/orders/2?tab=todo&q=${q}"nth-child="1"nth-of-type="1";div.group:nth-child="3"`;
    expect(send({ $elements_chain: chain("홍길동") }).properties.$elements_chain).toBe(
      chain("[token]"),
    );
  });

  it("열지도는 지운 뒤 같은 주소가 되면 점을 합친다", () => {
    vi.stubGlobal("window", {});
    const url = (q: string) => `https://seller.picakes.com/stores/1/orders?q=${q}`;
    const event = send({ $heatmap_data: { [url("홍")]: [{ x: 1 }], [url("김")]: [{ x: 2 }] } });
    expect(event.properties.$heatmap_data).toEqual({
      "https://seller.picakes.com/stores/1/orders": [{ x: 1 }, { x: 2 }],
    });
  });
});

// 2027-01-02 검토: 로그아웃하면 posthog.reset()이 전역 속성까지 지워, 화면을 새로 열 때까지의 기록에 어느 웹·환경인지가 없었다
describe("syncPostHogUser — 로그아웃", () => {
  afterEach(() => {
    vi.doUnmock("posthog-js");
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("회원 묶음을 끊은 뒤에도 app·environment가 남는다", async () => {
    vi.stubEnv("VITE_PUBLIC_POSTHOG_KEY", "phc_test");
    vi.stubEnv("VITE_PUBLIC_NODE_ENV", "production");
    vi.stubGlobal("window", { location: { pathname: "/" } });
    // posthog-js처럼 reset이 회원 번호와 전역 속성을 모두 지우는 대역
    let stored: Record<string, unknown> = {};
    const posthog = {
      init: (_key: string, options: { loaded: (ph: unknown) => void }) => options.loaded(posthog),
      register: (properties: Record<string, unknown>) => Object.assign(stored, properties),
      get_distinct_id: () => stored.distinct_id,
      get_property: (name: string) => stored[name],
      identify: (id: string) =>
        Object.assign(stored, { distinct_id: id, $user_state: "identified" }),
      reset: vi.fn(() => {
        stored = { distinct_id: "anonymous-2" };
      }),
    };
    vi.doMock("posthog-js", () => ({ default: posthog }));
    vi.resetModules();
    const { syncPostHogUser } = await import("@/apps/web-seller/common/config/posthog.config");

    syncPostHogUser(`x.${btoa(JSON.stringify({ sub: "member-1" }))}.y`);
    await vi.waitFor(() => expect(stored.distinct_id).toBe("member-1"));
    syncPostHogUser(null);
    await vi.waitFor(() => expect(posthog.reset).toHaveBeenCalledOnce());

    expect(stored).toEqual({
      distinct_id: "anonymous-2",
      app: "web-seller",
      environment: "production",
    });
  });
});
