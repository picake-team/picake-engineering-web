import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isOwnStoreBrowser,
  recordStoreVisit,
  resolveVisitSource,
} from "@/apps/web-user/features/store/utils/store-visit.util";
import { storeApi } from "@/apps/web-user/features/store/apis/store.api";

vi.mock("@/apps/web-user/features/store/apis/store.api", () => ({
  storeApi: { recordVisit: vi.fn(() => Promise.resolve()) },
}));

const recordVisit = vi.mocked(storeApi.recordVisit);

describe("어디서 왔는지 (I-119)", () => {
  const from = (given: Partial<Parameters<typeof resolveVisitSource>[0]>) =>
    resolveVisitSource({ search: "", previousPath: null, referrer: "", ...given });

  it("사장님이 보낸 링크면 앞 화면과 상관없이 보낸 링크다", () => {
    expect(from({ search: "?from=link", previousPath: "/" })).toBe("LINK");
  });

  it.each([
    ["/", "HOME"],
    ["/search", "SEARCH"],
    ["/map", "MAP"],
    ["/map/search", "MAP"],
    ["/saved", "SAVED"],
    ["/mypage/saved", "SAVED"],
    ["/mypage/recent", "SAVED"],
    ["/mypage/order", "OTHER"],
    ["/chat/abc", "OTHER"],
  ] as const)("앞 화면 %s → %s", (previousPath, source) => {
    expect(from({ previousPath })).toBe(source);
  });

  it("스토어와 상품 사이를 오가거나 로그인을 다녀온 것은 비운다(처음 온 곳이 남게)", () => {
    for (const previousPath of ["/store/s1", "/product/p1", "/auth/login/kakao"]) {
      expect(from({ previousPath, entryPoint: "home" })).toBeUndefined();
    }
  });

  it.each([
    "https://m.search.naver.com/",
    "https://search.daum.net/search?q=케이크",
    "https://www.google.com/",
    "https://www.google.co.kr/",
    "https://www.bing.com/",
    "https://search.brave.com/",
    "android-app://com.google.android.googlequicksearchbox/",
  ])("처음 연 화면이고 검색 사이트에서 왔으면 검색: %s", (referrer) => {
    expect(from({ referrer })).toBe("OUTSIDE_SEARCH");
  });

  it.each([
    "",
    "https://accounts.google.com/",
    "https://mail.google.com/",
    "https://www.instagram.com/",
    "https://blog.naver.com/",
  ])("그 밖의 곳에서 처음 연 화면: '%s'", (referrer) => {
    expect(from({ referrer })).toBe("OTHER");
  });

  it("앞 화면을 모르면(새 탭) 목록이 상품 주소에 붙인 표시를 본다", () => {
    expect(from({ entryPoint: "category" })).toBe("SEARCH");
    expect(from({ entryPoint: "recent" })).toBe("SAVED");
    expect(from({ entryPoint: "direct" })).toBe("OTHER");
  });
});

describe("사장님 화면을 쓰는 브라우저", () => {
  it("쿠키에 적힌 스토어만 내 스토어다", () => {
    const cookie = "ph=1; picake_own_stores=store-1%2Cstore-2; a=b";
    expect(isOwnStoreBrowser("store-2", cookie)).toBe(true);
    expect(isOwnStoreBrowser("store", cookie)).toBe(false);
    expect(isOwnStoreBrowser("store-1", "")).toBe(false);
    expect(isOwnStoreBrowser("store-1", "not_picake_own_stores=store-1")).toBe(false);
  });
});

describe("recordStoreVisit", () => {
  let cookie = "";
  let webdriver = false;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2027-01-05T10:00:00+09:00") });
    cookie = "";
    webdriver = false;
    vi.stubGlobal("window", { localStorage: undefined });
    vi.stubGlobal("document", {
      get cookie() {
        return cookie;
      },
    });
    vi.stubGlobal("navigator", {
      userAgent: "iPhone",
      get webdriver() {
        return webdriver;
      },
    });
    recordVisit.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("같은 일은 30분 칸마다 한 번만 보내고, 상품이 다르면 따로 보낸다", () => {
    recordStoreVisit("slot", { kind: "PRODUCT_VIEW", productId: "p1" });
    recordStoreVisit("slot", { kind: "PRODUCT_VIEW", productId: "p1" });
    recordStoreVisit("slot", { kind: "PRODUCT_VIEW", productId: "p2" });
    expect(recordVisit).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(30 * 60 * 1000);
    recordStoreVisit("slot", { kind: "PRODUCT_VIEW", productId: "p1" });
    expect(recordVisit).toHaveBeenCalledTimes(3);
    expect(recordVisit).toHaveBeenLastCalledWith("slot", {
      kind: "PRODUCT_VIEW",
      productId: "p1",
      visitorKey: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
  });

  it("보내지 못했으면 다음에 다시 보낸다", async () => {
    recordVisit.mockRejectedValueOnce(new Error("network"));
    recordStoreVisit("retry", { kind: "STORE_VIEW" });
    await vi.advanceTimersByTimeAsync(0);
    recordStoreVisit("retry", { kind: "STORE_VIEW" });
    expect(recordVisit).toHaveBeenCalledTimes(2);
  });

  it("내 스토어를 관리하는 브라우저면 표시해 보내고, 자동화 브라우저는 보내지 않는다", () => {
    cookie = "picake_own_stores=mine";
    recordStoreVisit("mine", { kind: "STORE_VIEW" });
    expect(recordVisit).toHaveBeenLastCalledWith(
      "mine",
      expect.objectContaining({ ownDevice: true }),
    );
    webdriver = true;
    recordStoreVisit("robot", { kind: "STORE_VIEW" });
    expect(recordVisit).toHaveBeenCalledTimes(1);
  });
});
