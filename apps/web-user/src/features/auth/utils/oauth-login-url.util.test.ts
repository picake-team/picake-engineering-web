import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getAppleOAuthLoginUrl,
  getGoogleOAuthLoginUrl,
  getKakaoOAuthLoginUrl,
  getNaverOAuthLoginUrl,
} from "@/apps/web-user/features/auth/utils/oauth-login-url.util";
import { isNaverOAuthStateValid } from "@/apps/web-user/features/auth/utils/naver-oauth-state.util";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
    key: (i) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size;
    },
  };
}

describe("손님 소셜 로그인 주소 — 네 곳 모두 이 탭의 state(12-22 검토)", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      sessionStorage: memoryStorage(),
      location: { origin: "https://picakes.com" },
    });
    vi.stubEnv("NEXT_PUBLIC_KAKAO_REST_API_KEY", "kakao-key");
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "google-id");
    vi.stubEnv("NEXT_PUBLIC_NAVER_CLIENT_ID", "naver-id");
    vi.stubEnv("NEXT_PUBLIC_APPLE_CLIENT_ID", "apple-id");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("카카오·구글·네이버·애플 주소에 state가 붙고 콜백에서 확인할 값으로 저장돼 있다", () => {
    for (const build of [
      getKakaoOAuthLoginUrl,
      getGoogleOAuthLoginUrl,
      getNaverOAuthLoginUrl,
      getAppleOAuthLoginUrl,
    ]) {
      const url = new URL(build()!);
      const state = url.searchParams.get("state") ?? "";
      expect(state).toMatch(/^[0-9a-f]{32}$/);
      expect(isNaverOAuthStateValid(state)).toBe(true);
    }
  });

  it("카카오는 손님 약관 태그·돌아오는 주소를 그대로 싣는다", () => {
    const url = new URL(getKakaoOAuthLoginUrl()!);
    expect(url.searchParams.get("redirect_uri")).toBe("https://picakes.com/auth/login/kakao");
    expect(url.searchParams.get("service_terms")).toContain("picake_c_tos");
  });
});
