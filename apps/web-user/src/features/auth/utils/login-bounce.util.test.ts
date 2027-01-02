import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LOGIN_BOUNCE_WINDOW_MS,
  clearLoginPending,
  currentNavigationType,
  isIosDevice,
  loginBrowserUrl,
  markLoginStart,
  markOpenInBrowser,
  setLoginResumePath,
  safariOpenUrl,
  takeLoginBounce,
  type OpenedPage,
  type PageNavigationType,
} from "@/apps/web-user/features/auth/utils/login-bounce.util";

const KEY = "picake:loginPending";
const T0 = 1_766_400_000_000;
const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Mobile/15E148 Safari/604.1";
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 15; SM-F956N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
const MAC_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

/** 새로 연 페이지(기본: ChatGPT가 다시 연 것처럼 링크로·넘어온 곳 없음) */
function opened(
  pathname: string,
  navigationType: PageNavigationType = "navigate",
  referrer = "",
): OpenedPage {
  return { pathname, navigationType, referrer, host: "picakes.com" };
}

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

function stubWindow(extra: Record<string, unknown> = {}) {
  const localStorage = fakeStorage();
  vi.stubGlobal("window", {
    localStorage,
    location: { pathname: "/quote/new", search: "?entry=design" },
    navigator: { userAgent: IPHONE_UA, maxTouchPoints: 5 },
    ...extra,
  });
  return localStorage;
}

describe("로그인 튕김 알아채기(ChatGPT 아이폰 앱 안 브라우저)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("누른 뒤 처리 화면을 거치지 않고 링크로 새로 열리면 튕김 — 누른 곳·로그인 방법을 돌려주고 표시를 지운다", () => {
    const storage = stubWindow();
    markLoginStart("kakao", T0);
    expect(storage.map.has(KEY)).toBe(true);

    const bounce = takeLoginBounce(opened("/"), T0 + 5_000);
    expect(bounce).toEqual({
      kind: "login",
      provider: "kakao",
      from: "/quote/new?entry=design",
      at: T0,
    });
    expect(storage.map.has(KEY)).toBe(false);
    // 한 번 누른 것은 한 번만
    expect(takeLoginBounce(opened("/"), T0 + 6_000)).toBeNull();
  });

  it("쓰던 내용이 있는 화면은 그 내용을 담은 주소로 이어 열게 한다(견적 요청서)", () => {
    stubWindow();
    setLoginResumePath(() => "/quote/new?entry=AI&date=2027-01-10");
    markLoginStart("kakao", T0);
    expect(takeLoginBounce(opened("/"), T0 + 5_000)?.from).toBe(
      "/quote/new?entry=AI&date=2027-01-10",
    );
    // 화면을 떠나면 다시 지금 주소
    setLoginResumePath(null);
    markLoginStart("kakao", T0);
    expect(takeLoginBounce(opened("/"), T0 + 5_000)?.from).toBe("/quote/new?entry=design");
  });

  it("로그인 처리 화면(/auth/…)이 열리면 튕김이 아니다 — 성공·취소·오류 모두 거치는 곳", () => {
    const storage = stubWindow();
    markLoginStart("apple", T0);
    expect(takeLoginBounce(opened("/auth/login/apple/callback"), T0 + 3_000)).toBeNull();
    expect(storage.map.has(KEY)).toBe(false);
  });

  it("뒤로 가기·새로 고침으로 돌아온 것은 튕김이 아니다(표시는 지운다)", () => {
    const storage = stubWindow();
    markLoginStart("google", T0);
    expect(takeLoginBounce(opened("/quote/new", "back_forward"), T0 + 3_000)).toBeNull();
    expect(storage.map.has(KEY)).toBe(false);

    markLoginStart("google", T0);
    expect(takeLoginBounce(opened("/quote/new", "reload"), T0 + 3_000)).toBeNull();
    expect(storage.map.has(KEY)).toBe(false);
  });

  it("1분이 지났거나 시각이 앞이면(기기 시계가 바뀜) 튕김으로 보지 않는다", () => {
    stubWindow();
    markLoginStart("kakao", T0);
    expect(takeLoginBounce(opened("/"), T0 + LOGIN_BOUNCE_WINDOW_MS + 1)).toBeNull();

    markLoginStart("kakao", T0);
    expect(takeLoginBounce(opened("/"), T0 + LOGIN_BOUNCE_WINDOW_MS)).not.toBeNull();

    markLoginStart("kakao", T0);
    expect(takeLoginBounce(opened("/"), T0 - 1)).toBeNull();
  });

  it("표시가 없거나 알아볼 수 없으면 아무것도 아니다", () => {
    const storage = stubWindow();
    expect(takeLoginBounce(opened("/"), T0)).toBeNull();

    storage.setItem(KEY, "{broken");
    expect(takeLoginBounce(opened("/"), T0)).toBeNull();
    expect(storage.map.has(KEY)).toBe(false);

    storage.setItem(KEY, JSON.stringify({ kind: "login", provider: "line", from: "/", at: T0 }));
    expect(takeLoginBounce(opened("/"), T0)).toBeNull();
  });

  it('"Safari로 열기"를 누른 뒤 다시 열리면 browser로 돌려준다(주소 복사로 바꿔 보이기)', () => {
    stubWindow();
    markOpenInBrowser({ provider: "kakao", from: "/quote/new" }, T0);
    expect(takeLoginBounce(opened("/"), T0 + 4_000)).toEqual({
      kind: "browser",
      provider: "kakao",
      from: "/quote/new",
      at: T0,
    });
  });

  it("앱(웹뷰) 안에서는 표시를 남기지 않는다 — 로그인이 같은 웹뷰 안에서 끝난다", () => {
    const storage = stubWindow({ PicakeApp: { platform: "ios" } });
    markLoginStart("kakao", T0);
    expect(storage.map.has(KEY)).toBe(false);
  });

  it("아이폰이 아니면 표시를 남기지 않는다 — 튕김은 아이폰에서만 봤고 PC는 새 탭으로 여는 일이 흔하다", () => {
    let storage = stubWindow({ navigator: { userAgent: ANDROID_UA, maxTouchPoints: 5 } });
    markLoginStart("kakao", T0);
    expect(storage.map.has(KEY)).toBe(false);

    storage = stubWindow({ navigator: { userAgent: MAC_UA, maxTouchPoints: 0 } });
    markLoginStart("google", T0);
    expect(storage.map.has(KEY)).toBe(false);
  });

  it("로그인 회사·우리 사이트에서 넘어왔거나 약관 페이지면 튕김이 아니다(동의 화면의 약관 보기, 표시는 지운다)", () => {
    const storage = stubWindow();
    markLoginStart("kakao", T0);
    expect(
      takeLoginBounce(
        opened("/mypage/terms/privacy-policy", "navigate", "https://kauth.kakao.com/"),
        T0 + 3_000,
      ),
    ).toBeNull();
    expect(storage.map.has(KEY)).toBe(false);

    markLoginStart("google", T0);
    expect(
      takeLoginBounce(opened("/", "navigate", "https://accounts.google.com/"), T0 + 3_000),
    ).toBeNull();
    markLoginStart("naver", T0);
    expect(
      takeLoginBounce(opened("/", "navigate", "https://nid.naver.com/"), T0 + 3_000),
    ).toBeNull();
    markLoginStart("apple", T0);
    expect(
      takeLoginBounce(opened("/", "navigate", "https://appleid.apple.com/"), T0 + 3_000),
    ).toBeNull();
    markLoginStart("kakao", T0);
    expect(
      takeLoginBounce(opened("/quote/new", "navigate", "https://picakes.com/mypage"), T0 + 3_000),
    ).toBeNull();
    // 넘어온 곳이 없어도 약관 페이지는 아니다
    markLoginStart("kakao", T0);
    expect(takeLoginBounce(opened("/mypage/terms/third-party-consent"), T0 + 3_000)).toBeNull();
  });

  it("다른 곳(ChatGPT 등)에서 넘어왔거나 넘어온 곳을 모르면 튕김으로 본다", () => {
    stubWindow();
    markLoginStart("kakao", T0);
    expect(
      takeLoginBounce(opened("/", "navigate", "https://chatgpt.com/"), T0 + 3_000),
    ).not.toBeNull();
    markLoginStart("kakao", T0);
    expect(takeLoginBounce(opened("/", "navigate", "not a url"), T0 + 3_000)).not.toBeNull();
    // 이름만 비슷한 곳은 로그인 회사가 아니다
    markLoginStart("kakao", T0);
    expect(
      takeLoginBounce(opened("/", "navigate", "https://notkakao.com/"), T0 + 3_000),
    ).not.toBeNull();
  });

  it("저장소를 못 써도 오류 없이 넘어간다(로그인은 그대로)", () => {
    const denied = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("window", {
      localStorage: { getItem: denied, setItem: denied, removeItem: denied },
      location: { pathname: "/", search: "" },
      navigator: { userAgent: IPHONE_UA, maxTouchPoints: 5 },
    });
    expect(() => markLoginStart("kakao", T0)).not.toThrow();
    expect(() => markOpenInBrowser({ provider: "kakao", from: "/" }, T0)).not.toThrow();
    expect(() => clearLoginPending()).not.toThrow();
    expect(takeLoginBounce(opened("/"), T0)).toBeNull();
  });
});

describe("다른 브라우저로 열 주소", () => {
  it("누른 화면으로 연다(쿼리 그대로 — ChatGPT 유입 표시도 남는다)", () => {
    expect(loginBrowserUrl("https://picakes.com", "/quote/new?entry=design")).toBe(
      "https://picakes.com/quote/new?entry=design",
    );
    expect(loginBrowserUrl("https://picakes.com", "/?utm_source=chatgpt.com")).toBe(
      "https://picakes.com/?utm_source=chatgpt.com",
    );
  });

  it("로그인·가입 화면과 바깥 주소는 홈으로", () => {
    expect(loginBrowserUrl("https://picakes.com", "/auth/login")).toBe("https://picakes.com/");
    expect(loginBrowserUrl("https://picakes.com", "/auth/register/kakao")).toBe(
      "https://picakes.com/",
    );
    expect(loginBrowserUrl("https://picakes.com", "//evil.example")).toBe("https://picakes.com/");
    expect(loginBrowserUrl("https://picakes.com", "https://evil.example")).toBe(
      "https://picakes.com/",
    );
  });

  it("Safari로 바로 여는 주소는 https만 바꾼다", () => {
    expect(safariOpenUrl("https://picakes.com/quote/new")).toBe(
      "x-safari-https://picakes.com/quote/new",
    );
    expect(safariOpenUrl("http://localhost:3001/")).toBe("http://localhost:3001/");
  });
});

describe("아이폰 알아보기", () => {
  it("아이폰·아이패드(맥처럼 알리는 아이패드 포함)", () => {
    expect(
      isIosDevice(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(true);
    expect(
      isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", 5),
    ).toBe(true);
    expect(
      isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", 0),
    ).toBe(false);
    expect(
      isIosDevice("Mozilla/5.0 (Linux; Android 15; SM-F956N) AppleWebKit/537.36 Chrome/143.0"),
    ).toBe(false);
  });
});

describe("이 문서를 어떻게 열었나", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("Navigation Timing 값을 쓰고, 옛 값·없으면 navigate", () => {
    vi.stubGlobal("window", {
      performance: { getEntriesByType: () => [{ type: "back_forward" }] },
    });
    expect(currentNavigationType()).toBe("back_forward");

    vi.stubGlobal("window", {
      performance: { getEntriesByType: () => [], navigation: { type: 1 } },
    });
    expect(currentNavigationType()).toBe("reload");

    vi.stubGlobal("window", { performance: undefined });
    expect(currentNavigationType()).toBe("navigate");
  });
});
