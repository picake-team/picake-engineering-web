import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { retryAfterServerDisconnect } from "./socket-server-disconnect.util";

/** socket.io 소켓 흉내(on·off·connect만) */
function fakeSocket() {
  const handlers = new Map<string, Set<(arg?: unknown) => void>>();
  return {
    connect: vi.fn(),
    on(event: string, fn: (arg?: unknown) => void) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(fn);
      return this;
    },
    off(event: string, fn: (arg?: unknown) => void) {
      handlers.get(event)?.delete(fn);
      return this;
    },
    fire(event: string, arg?: unknown) {
      handlers.get(event)?.forEach((fn) => fn(arg));
    },
  };
}

describe("서버가 소켓을 끊으면 다시 붙기(12-22 검토)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("점검 모드·접속 확인 오류로 서버가 끊으면 30초 뒤 다시 붙는다", () => {
    const socket = fakeSocket();
    retryAfterServerDisconnect(socket as never);
    socket.fire("connect");
    socket.fire("error", { code: "SERVICE_UNAVAILABLE" });
    socket.fire("disconnect", "io server disconnect");
    vi.advanceTimersByTime(29_999);
    expect(socket.connect).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(socket.connect).toHaveBeenCalledTimes(1);
  });

  it("출입증이 없거나 계정이 없어 끊긴 것은 다시 붙지 않는다", () => {
    const socket = fakeSocket();
    retryAfterServerDisconnect(socket as never);
    socket.fire("connect");
    socket.fire("error", { code: "USER_NOT_FOUND" });
    socket.fire("disconnect", "io server disconnect");
    vi.advanceTimersByTime(60_000);
    expect(socket.connect).not.toHaveBeenCalled();
  });

  it("출입증이 만료돼 끊기면 되풀이하지 않고 로그인을 확인하게 한다(30초마다 끝없이 붙던 것, 12-23 검토)", () => {
    const socket = fakeSocket();
    const onTokenExpired = vi.fn();
    retryAfterServerDisconnect(socket as never, { onTokenExpired });
    socket.fire("connect");
    socket.fire("error", { code: "TOKEN_EXPIRED" });
    socket.fire("disconnect", "io server disconnect");
    vi.advanceTimersByTime(10 * 60_000);
    expect(onTokenExpired).toHaveBeenCalledTimes(1);
    expect(socket.connect).not.toHaveBeenCalled();
  });

  it("서버가 꺼져 끊긴 것(socket.io가 스스로 다시 붙음)과 떼어 낸 뒤에는 손대지 않는다", () => {
    const socket = fakeSocket();
    const detach = retryAfterServerDisconnect(socket as never);
    socket.fire("disconnect", "transport close");
    vi.advanceTimersByTime(60_000);
    expect(socket.connect).not.toHaveBeenCalled();

    socket.fire("disconnect", "io server disconnect");
    detach();
    vi.advanceTimersByTime(60_000);
    expect(socket.connect).not.toHaveBeenCalled();
  });
});
