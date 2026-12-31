import { beforeEach, describe, expect, it, vi } from "vitest";

// 시험 안에서 화면 코드를 새로 불러와, 컴퓨터가 바쁘면 기본 5초를 넘는다
vi.setConfig({ testTimeout: 20_000 });

/** 브라우저 저장소·창 흉내 */
async function setup() {
  vi.resetModules();
  const data = new Map<string, string>();
  const target = new EventTarget();
  const deleteDatabase = vi.fn();
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  vi.stubGlobal("window", {
    localStorage,
    indexedDB: { deleteDatabase },
    location: { reload: () => undefined },
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
  });
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response()));
  const { useAuthStore } = await import("@/apps/web-user/common/store/auth.store");
  const { useQuoteDraftStore } =
    await import("@/apps/web-user/features/quote/store/quote-draft.store");
  useQuoteDraftStore.getState().update({ description: "하트 케이크", requestNote: "초 3개" });
  return { data, deleteDatabase, useAuthStore, useQuoteDraftStore };
}

describe("로그아웃하면 이 기기에 남은 쓰던 글을 지운다(12-23 검토)", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("손님이 누른 로그아웃: 견적 요청서와 로그인 전에 고른 예약이 지워진다", async () => {
    const t = await setup();
    expect(t.data.get("picake:quoteDraft")).toContain("하트 케이크");
    await t.useAuthStore.getState().handleLogoutByEnvironment();
    expect(t.useQuoteDraftStore.getState().draft.description).toBe("");
    expect(t.data.get("picake:quoteDraft") ?? "").not.toContain("하트 케이크");
    expect(t.deleteDatabase).toHaveBeenCalledWith("picake-reservation-draft");
  });

  it("로그인이 만료돼 저절로 로그아웃된 것은 지우지 않는다(다시 로그인해 이어 쓴다)", async () => {
    const t = await setup();
    t.useAuthStore.getState().logout();
    expect(t.useQuoteDraftStore.getState().draft.description).toBe("하트 케이크");
    expect(t.deleteDatabase).not.toHaveBeenCalled();
  });
});
