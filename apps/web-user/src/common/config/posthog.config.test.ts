import type { CaptureResult } from "posthog-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isReplayBlockedPath,
  sanitizeEvent,
  sanitizeReplayUrl,
} from "@/apps/web-user/common/config/posthog.config";

describe("isReplayBlockedPath", () => {
  it("로그인·가입(/auth)과 사장님 견적 링크(/q)는 녹화하지 않는다", () => {
    expect(isReplayBlockedPath("/auth/login")).toBe(true);
    expect(isReplayBlockedPath("/auth/callback/kakao")).toBe(true);
    expect(isReplayBlockedPath("/q/abc123")).toBe(true);
  });

  it("채팅 목록·방(/chat)은 녹화하지 않는다(F-66)", () => {
    expect(isReplayBlockedPath("/chat")).toBe(true);
    expect(isReplayBlockedPath("/chat/thread-1")).toBe(true);
    expect(isReplayBlockedPath("/chat/store/store-1")).toBe(true);
    expect(isReplayBlockedPath("/chatting")).toBe(false);
  });

  it("그 밖의 화면은 녹화한다", () => {
    expect(isReplayBlockedPath("/")).toBe(false);
    expect(isReplayBlockedPath("/quote/new")).toBe(false);
    expect(isReplayBlockedPath("/qa")).toBe(false);
    expect(isReplayBlockedPath("/store/1")).toBe(false);
    expect(isReplayBlockedPath(null)).toBe(false);
  });
});

describe("sanitizeEvent — 앱 버전", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function send(properties: Record<string, unknown>) {
    return sanitizeEvent({ uuid: "u", event: "$pageview", properties } as CaptureResult)!
      .properties;
  }

  it("앱 안이면 surface app과 앱이 알려 준 버전·빌드·OS를 붙인다", () => {
    vi.stubGlobal("window", {
      PicakeApp: { app: "customer", platform: "ios", version: "1.0.1", build: "18" },
    });
    expect(send({ $current_url: "https://picakes.com/" })).toMatchObject({
      surface: "app",
      app_version: "1.0.1",
      app_build: "18",
      app_platform: "ios",
    });
  });

  it("브라우저면 surface web이고 앱 버전 속성은 없다", () => {
    vi.stubGlobal("window", {});
    const properties = send({});
    expect(properties.surface).toBe("web");
    expect(properties).not.toHaveProperty("app_version");
    expect(properties).not.toHaveProperty("app_build");
    expect(properties).not.toHaveProperty("app_platform");
  });

  it("앱이 버전을 못 읽었으면(빈 글자) 그 속성만 뺀다", () => {
    vi.stubGlobal("window", { PicakeApp: { platform: "android", version: "", build: "" } });
    const properties = send({});
    expect(properties).toMatchObject({ surface: "app", app_platform: "android" });
    expect(properties).not.toHaveProperty("app_version");
    expect(properties).not.toHaveProperty("app_build");
  });

  it("민감한 주소 값은 그대로 지운다", () => {
    vi.stubGlobal("window", { PicakeApp: { platform: "android", version: "1.0.1", build: "18" } });
    expect(send({ $current_url: "https://picakes.com/x?code=secret&a=1" }).$current_url).toBe(
      "https://picakes.com/x?a=1",
    );
  });
});

// 12-23 검토: 상용 이벤트에 처음 들어온 주소($session_entry_url)로 견적 링크 열쇠가 실려 있었다
describe("sanitizeEvent — 견적 링크 열쇠", () => {
  it("주소·길이 어디에 실리든 열쇠를 지우고, 검색어처럼 쓰는 값은 그대로 둔다", () => {
    const event = sanitizeEvent({
      uuid: "u",
      event: "$autocapture",
      properties: {
        token: "phc_x",
        $current_url: "https://picakes.com/search?q=하트",
        $session_entry_url: "https://picakes.com/q/AbC_d-123456789012",
        $session_entry_pathname: "/q/AbC_d-123456789012",
        $elements: [{ attr__href: "/q/AbC_d-123456789012" }],
      },
      $set_once: { $initial_current_url: "https://picakes.com/q/AbC_d-123456789012" },
    } as unknown as CaptureResult)!;
    expect(JSON.stringify(event)).not.toContain("AbC_d-123456789012");
    expect(event.properties).toMatchObject({
      token: "phc_x",
      $current_url: "https://picakes.com/search?q=하트",
      $session_entry_url: "https://picakes.com/q/[token]",
      $session_entry_pathname: "/q/[token]",
    });
  });
});

describe("sanitizeEvent·sanitizeReplayUrl — 다른 웹에서 온 주소·자동 수집·바깥 주소", () => {
  const send = (properties: Record<string, unknown>) =>
    sanitizeEvent({ uuid: "u", event: "$x", properties } as unknown as CaptureResult)!.properties;

  it("사장님 웹 주문 찾기에 친 이름은 지우고, 손님이 찾은 케이크 말은 그대로", () => {
    expect(
      send({
        $session_entry_url: "https://seller.picakes.com/stores/1/orders?tab=todo&q=홍길동",
        $current_url: "https://picakes.com/search?q=하트",
      }),
    ).toMatchObject({
      $session_entry_url: "https://seller.picakes.com/stores/1/orders?tab=todo&q=[token]",
      $current_url: "https://picakes.com/search?q=하트",
    });
  });

  it("채운 견적 요청서 주소에서 손님이 적은 글·받을 동네를 모두 지우고, 나머지 값은 남긴다", () => {
    const query = new URLSearchParams({
      entry: "AI",
      date: "2027-01-10",
      size: "NO1",
      area: "서울 마포구 연남동",
      areaLat: "37.56",
      areaLng: "126.92",
      q: '글씨는 "지수야 생일 축하해"',
      note: "견과류 알레르기",
      utm_source: "claude",
    });
    const event = sanitizeEvent({
      event: "$pageview",
      uuid: "u",
      properties: {
        $current_url: `https://picakes.com/quote/new?${query}`,
        $pathname: "/quote/new",
        $session_entry_url: `https://picakes.com/quote/new?q=${encodeURIComponent("지수야")}`,
      },
    } as never);
    expect(event?.properties.$current_url).toBe(
      "https://picakes.com/quote/new?entry=AI&date=2027-01-10&size=NO1&area=[글]&areaLat=[글]&areaLng=[글]&q=[글]&note=[글]&utm_source=claude",
    );
    expect(event?.properties.$session_entry_url).toBe("https://picakes.com/quote/new?q=[글]");
  });

  it("채운 예약 주소에서 고른 옵션·적은 글을 지우고, 어디서 왔는지는 남긴다", () => {
    const query = new URLSearchParams({
      entry_point: "ai",
      pickup: "2027-01-09T14:00",
      "opt.레터링 문구": "지수야 축하해",
      note: "초 2개",
    });
    expect(send({ $current_url: `https://picakes.com/product/p1?${query}` }).$current_url).toMatch(
      /^https:\/\/picakes\.com\/product\/p1\?entry_point=ai&pickup=2027-01-09T14%3A00&opt\.[^=]+=\[글\]&note=\[글\]$/,
    );
  });

  it("자동 수집의 요소 글은 열쇠만 지우고 나머지는 그대로", () => {
    const chain = (v: string) =>
      `a:href="/auth/login?code=${v}"nth-child="1";div.box:nth-child="2"`;
    expect(send({ $elements_chain: chain("abc") }).$elements_chain).toBe(chain("[token]"));
  });

  it("녹화 조각의 내용은 그대로 두고, 같이 실린 사람 속성은 지운다", () => {
    const data = [{ type: 3 }];
    const event = sanitizeEvent({
      uuid: "u",
      event: "$snapshot",
      properties: { $snapshot_data: data },
      $set_once: { $initial_current_url: "https://picakes.com/q/AbC_d-123456789012" },
    } as unknown as CaptureResult)!;
    expect(event.properties.$snapshot_data).toBe(data);
    expect(event.$set_once).toEqual({ $initial_current_url: "https://picakes.com/q/[token]" });
  });

  it("녹화의 바깥 주소는 ? 뒤를 버리고, 우리 주소는 같은 규칙으로", () => {
    vi.stubGlobal("window", {
      location: { href: "https://picakes.com/map", hostname: "picakes.com" },
    });
    expect(
      sanitizeReplayUrl(
        "https://dapi.kakao.com/v2/local/search/keyword.json?x=127.05599&y=37.54468",
      ),
    ).toBe("https://dapi.kakao.com/v2/local/search/keyword.json");
    expect(
      sanitizeReplayUrl("https://api.picakes.com/v1/consumer/store?page=1&latitude=37.545"),
    ).toBe("https://api.picakes.com/v1/consumer/store?page=1&latitude=[좌표]");
    expect(sanitizeReplayUrl("https://picakes.com/q/AbC_d-123456789012")).toBe(
      "https://picakes.com/q/[token]",
    );
    vi.unstubAllGlobals();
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
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
    vi.stubEnv("NEXT_PUBLIC_NODE_ENV", "production");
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
    const { syncPostHogUser } = await import("@/apps/web-user/common/config/posthog.config");

    syncPostHogUser(`x.${btoa(JSON.stringify({ sub: "member-1" }))}.y`);
    await vi.waitFor(() => expect(stored.distinct_id).toBe("member-1"));
    syncPostHogUser(null);
    await vi.waitFor(() => expect(posthog.reset).toHaveBeenCalledOnce());

    expect(stored).toEqual({
      distinct_id: "anonymous-2",
      app: "web-user",
      environment: "production",
    });
  });
});
