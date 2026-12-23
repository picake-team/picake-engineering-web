import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pushEscape } from "@/apps/web-user/common/hooks/useEscapeKey";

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
