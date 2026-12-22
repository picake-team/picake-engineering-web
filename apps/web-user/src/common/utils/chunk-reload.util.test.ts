import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isChunkLoadError,
  reloadForChunkError,
  shouldReloadForChunk,
} from "@/apps/web-user/common/utils/chunk-reload.util";

function chunkError() {
  const error = new Error(
    "Loading chunk 4821 failed.\n(error: https://picakes.com/_next/static/chunks/4821.abc.js)",
  );
  error.name = "ChunkLoadError";
  return error;
}

function stubBrowser(options: { online?: boolean; storageBlocked?: boolean } = {}) {
  const store = new Map<string, string>();
  const reload = vi.fn();
  vi.stubGlobal("navigator", { onLine: options.online ?? true });
  vi.stubGlobal("window", { location: { reload } });
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => {
      if (options.storageBlocked) throw new Error("blocked");
      return store.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (options.storageBlocked) throw new Error("blocked");
      store.set(key, value);
    },
  });
  return reload;
}

describe("화면 조각을 못 받았을 때", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("조각 실패만 알아본다", () => {
    expect(isChunkLoadError(chunkError())).toBe(true);
    expect(isChunkLoadError(new Error("Loading CSS chunk 12 failed.\n(/_next/a.css)"))).toBe(true);
    expect(isChunkLoadError(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });

  it("인터넷이 되고 10초 안에 새로고침한 적이 없을 때만 새로고침", () => {
    expect(shouldReloadForChunk(100_000, null, true)).toBe(true);
    expect(shouldReloadForChunk(100_000, 95_000, true)).toBe(false); // 방금 했는데 또 실패
    expect(shouldReloadForChunk(100_000, 80_000, true)).toBe(true);
    expect(shouldReloadForChunk(100_000, null, false)).toBe(false); // 끊김
  });

  it("한 번 새로고침하고, 바로 또 실패하면 멈춘다", () => {
    vi.useFakeTimers({ now: new Date("2026-12-23T00:00:00Z") });
    const reload = stubBrowser();
    expect(reloadForChunkError()).toBe(true);
    expect(reloadForChunkError()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(reloadForChunkError()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("인터넷이 끊겼거나 저장소가 막혔으면 새로고침하지 않는다(끝없이 새로고침 막기)", () => {
    expect(stubBrowser({ online: false })).not.toHaveBeenCalled();
    expect(reloadForChunkError()).toBe(false);
    const reload = stubBrowser({ storageBlocked: true });
    expect(reloadForChunkError()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
