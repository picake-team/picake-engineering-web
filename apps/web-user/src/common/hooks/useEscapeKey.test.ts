import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeTop, pushEscape } from "@/apps/web-user/common/hooks/useEscapeKey";

describe("Esc로 창 닫기", () => {
  let listeners: ((e: Partial<KeyboardEvent>) => void)[] = [];
  const press = (over: Partial<KeyboardEvent> = {}) =>
    [...listeners].forEach((l) => l({ key: "Escape", isComposing: false, ...over }));

  beforeEach(() => {
    listeners = [];
    vi.stubGlobal("document", {
      addEventListener: (_: string, l: (typeof listeners)[number]) => listeners.push(l),
      removeEventListener: (_: string, l: (typeof listeners)[number]) => {
        listeners = listeners.filter((x) => x !== l);
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("창 위에 창이 있으면 한 번에 맨 위 창 하나만 닫는다", () => {
    const closed: string[] = [];
    const removeSheet = pushEscape({ current: () => (closed.push("동네 창"), removeSheet()) });
    const removeModal = pushEscape({ current: () => (closed.push("안내"), removeModal()) });
    press();
    expect(closed).toEqual(["안내"]);
    press();
    expect(closed).toEqual(["안내", "동네 창"]);
    press();
    expect(closed).toHaveLength(2);
    expect(listeners).toHaveLength(0);
  });

  it("앱이 물으면 맨 위 창을 닫고, 닫을 창이 있었는지 답한다", () => {
    expect(closeTop()).toBe(false);
    const close = vi.fn(() => remove());
    const remove = pushEscape({ current: close });
    expect(closeTop()).toBe(true);
    expect(close).toHaveBeenCalledTimes(1);
    expect(closeTop()).toBe(false);
  });

  it("다른 키와 한글 조합 중의 Esc에는 닫지 않는다", () => {
    const close = vi.fn();
    const remove = pushEscape({ current: close });
    press({ key: "Enter" });
    press({ isComposing: true });
    expect(close).not.toHaveBeenCalled();
    press();
    expect(close).toHaveBeenCalledTimes(1);
    remove();
  });
});

describe("뒤로 단추로 창 닫기(크롬 계열)", () => {
  let onNavigate: ((e: Event) => void) | undefined;
  const go = (over: object = {}) => {
    const e = {
      navigationType: "traverse",
      userInitiated: true,
      cancelable: true,
      destination: { index: 2 },
      preventDefault: vi.fn(),
      ...over,
    };
    onNavigate?.(e as unknown as Event);
    return e.preventDefault;
  };
  const stub = (userAgent: string) => {
    vi.stubGlobal("document", { addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.stubGlobal("navigator", { userAgent });
    vi.stubGlobal("window", {
      navigation: {
        currentEntry: { index: 3 },
        addEventListener: (_: string, l: typeof onNavigate) => (onNavigate = l),
        removeEventListener: () => (onNavigate = undefined),
      },
    });
  };
  afterEach(() => {
    onNavigate = undefined;
    vi.unstubAllGlobals();
  });

  it("손님이 누른 뒤로는 붙잡아 맨 위 창만 닫고, 창이 없으면 듣지 않는다", () => {
    stub("Mozilla/5.0 (Linux; Android 15) Chrome/143.0.0.0 Mobile Safari/537.36");
    const below = vi.fn();
    const top = vi.fn();
    const removeBelow = pushEscape({ current: below });
    const removeTop = pushEscape({ current: top });
    expect(go()).toHaveBeenCalledTimes(1);
    expect(top).toHaveBeenCalledTimes(1);
    expect(below).not.toHaveBeenCalled();
    removeTop();
    removeBelow();
    expect(onNavigate).toBeUndefined();
  });

  it("코드가 부른 뒤로·앞으로 가기·다른 화면으로 가기·붙잡을 수 없는 뒤로는 그대로 둔다", () => {
    stub("Mozilla/5.0 (Windows NT 10.0) Chrome/143.0.0.0 Safari/537.36");
    const close = vi.fn();
    const remove = pushEscape({ current: close });
    for (const over of [
      { userInitiated: false },
      { destination: { index: 4 } },
      { navigationType: "push", destination: { index: -1 } },
      { cancelable: false },
    ]) {
      expect(go(over)).not.toHaveBeenCalled();
    }
    expect(close).not.toHaveBeenCalled();
    remove();
  });

  it("사파리는 걸지 않는다", () => {
    stub("Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) Version/26.2 Safari/604.1");
    const remove = pushEscape({ current: vi.fn() });
    expect(onNavigate).toBeUndefined();
    remove();
  });
});
