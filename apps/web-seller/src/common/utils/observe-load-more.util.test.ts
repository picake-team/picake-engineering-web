import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LOAD_MORE_RETRY_MS,
  observeLoadMore,
} from "@/apps/web-seller/common/utils/observe-load-more.util";

let show: (visible: boolean) => void = () => undefined;

/** 붙자마자 지금 보이는지를 한 번 알려 주는 것까지 흉내(실제 브라우저와 같음) */
function stubObserver(visibleAtStart: boolean) {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        show = (visible) => callback([{ isIntersecting: visible }]);
      }
      observe() {
        show(visibleAtStart);
      }
      disconnect() {
        show = () => undefined;
      }
    },
  );
}

describe("목록 끝이 보이면 다음 쪽 부르기", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("보이면 바로 부른다", () => {
    stubObserver(true);
    const load = vi.fn();
    observeLoadMore({} as Element, load, { failed: false });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("방금 실패했으면 쉬지 않고 되풀이하지 않고 5초 뒤 한 번 더 부른다(초당 60번 요청하던 것, 12-23 검토)", () => {
    stubObserver(true);
    const load = vi.fn();
    observeLoadMore({} as Element, load, { failed: true });
    vi.advanceTimersByTime(LOAD_MORE_RETRY_MS - 1);
    expect(load).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("실패한 뒤 끝을 벗어났다 다시 내려오면 바로 부르고, 떼면 더 부르지 않는다", () => {
    stubObserver(true);
    const load = vi.fn();
    const detach = observeLoadMore({} as Element, load, { failed: true });
    show(false);
    show(true);
    expect(load).toHaveBeenCalledTimes(1);
    detach();
    vi.advanceTimersByTime(60_000);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
