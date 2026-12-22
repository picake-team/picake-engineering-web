import { beforeEach, describe, expect, it, vi } from "vitest";

const jwt = (sub: string, n = 1) =>
  `x.${Buffer.from(JSON.stringify({ sub, n })).toString("base64url")}.y`;

const stored = (token: string | null) =>
  JSON.stringify({ state: { isAuthenticated: !!token, accessToken: token }, version: 0 });

/** 브라우저 저장소·창 흉내. fire()는 "다른 탭이 저장소를 바꿈" */
async function setup() {
  vi.resetModules();
  const data = new Map<string, string>();
  const listeners = new Set<(event: { key: string | null }) => void>();
  const reload = vi.fn();
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", {
    localStorage,
    location: { reload },
    addEventListener: (_: string, fn: (event: { key: string | null }) => void) => listeners.add(fn),
    removeEventListener: () => undefined,
  });
  const store = await import("@/apps/web-user/common/store/auth.store");
  store.syncAuthAcrossTabs();
  const otherTab = (token: string | null) => {
    data.set("picake:auth", stored(token));
    listeners.forEach((fn) => fn({ key: "picake:auth" }));
  };
  return { ...store, data, reload, otherTab };
}

describe("탭끼리 로그인 맞추기(12-23 검토)", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("다른 탭에서 로그아웃하면 이 탭도 로그아웃된다", async () => {
    const t = await setup();
    t.useAuthStore.getState().login(jwt("a"));
    t.otherTab(null);
    expect(t.useAuthStore.getState()).toMatchObject({ isAuthenticated: false, accessToken: null });
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("같은 계정으로 다시 로그인한 것은 출입증만 바꾸고, 다른 계정이면 화면을 처음부터 다시 연다", async () => {
    const t = await setup();
    t.useAuthStore.getState().login(jwt("a", 1));
    t.otherTab(jwt("a", 2));
    expect(t.useAuthStore.getState().accessToken).toBe(jwt("a", 2));
    expect(t.reload).not.toHaveBeenCalled();
    t.otherTab(jwt("b"));
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("옛 출입증으로 보낸 요청의 만료(401)는 다른 탭에서 새로 한 로그인을 지우지 않는다", async () => {
    const t = await setup();
    t.useAuthStore.getState().login(jwt("a", 1));
    // 숨어 있던 탭이라 아직 알림을 못 받은 경우: 저장소만 바뀌어 있다
    t.data.set("picake:auth", stored(jwt("a", 2)));
    expect(t.isCurrentLogin(`Bearer ${jwt("a", 1)}`)).toBe(false);
    expect(t.useAuthStore.getState().accessToken).toBe(jwt("a", 2));
    expect(t.isCurrentLogin(`Bearer ${jwt("a", 2)}`)).toBe(true);
  });
});
