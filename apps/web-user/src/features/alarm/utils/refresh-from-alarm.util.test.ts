import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  refreshAfterReconnect,
  refreshFromAlarm,
  refreshQuotes,
} from "@/apps/web-user/features/alarm/utils/refresh-from-alarm.util";
import type { AlarmNotificationItem } from "@/apps/web-user/features/alarm/types/alarm.type";
import { quoteQueryKeys } from "@/apps/web-user/features/quote/constants/quote.constant";

const item = (patch: Partial<AlarmNotificationItem>): AlarmNotificationItem => ({
  id: "n1",
  createdAt: "2026-12-23T00:00:00.000Z",
  appSurface: "USER_WEB",
  title: "",
  body: "",
  read: false,
  storeId: null,
  orderId: null,
  ...patch,
});

/** 다시 읽으라고 한 쿼리 키의 첫 이름들 */
function refreshed(run: (client: { invalidateQueries: never }) => void): string[] {
  const invalidateQueries = vi.fn().mockResolvedValue(undefined);
  run({ invalidateQueries } as never);
  return [...new Set(invalidateQueries.mock.calls.map(([f]) => String(f.queryKey[0])))];
}

beforeEach(() => vi.stubGlobal("document", { visibilityState: "visible" }));
afterEach(() => vi.unstubAllGlobals());

describe("받은 견적은 읽는 순간 '본 것'이 된다", () => {
  /** 화면에 떠 있는 받은 견적·안 본 견적 숫자를 한 번 읽어 둔 뒤, 신호가 왔을 때 다시 읽은 것 */
  async function readAfterSignal(visibilityState: "visible" | "hidden") {
    const client = new QueryClient();
    const read: string[] = [];
    const watch = (name: string, queryKey: readonly unknown[]) =>
      new QueryObserver(client, {
        queryKey,
        staleTime: Infinity,
        queryFn: () => {
          read.push(name);
          return Promise.resolve(name);
        },
      }).subscribe(() => undefined);
    const stops = [
      watch("받은 견적", quoteQueryKeys.quotes("q1")),
      watch("안 본 숫자", quoteQueryKeys.unseen),
    ];
    await vi.waitFor(() => {
      expect(client.getQueryData(quoteQueryKeys.quotes("q1"))).toBeDefined();
      expect(client.getQueryData(quoteQueryKeys.unseen)).toBeDefined();
    });
    read.length = 0;
    vi.stubGlobal("document", { visibilityState });
    refreshQuotes(client);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const stale = client.getQueryState(quoteQueryKeys.quotes("q1"))?.isInvalidated;
    stops.forEach((stop) => stop());
    return { read: read.sort(), stale };
  }

  it("보고 있는 화면이면 바로 다시 읽는다", async () => {
    expect((await readAfterSignal("visible")).read).toEqual(["받은 견적", "안 본 숫자"]);
  });

  it("숨은 탭이면 받은 견적은 읽지 않고 낡았다고만 표시한다(돌아올 때 읽음)", async () => {
    expect(await readAfterSignal("hidden")).toEqual({ read: ["안 본 숫자"], stale: true });
  });
});

describe("알림이 오면 보고 있는 화면도 바뀐다", () => {
  it("주문 알림이면 주문을, 견적 알림이면 견적을 다시 읽는다", () => {
    expect(refreshed((c) => refreshFromAlarm(c, item({ orderId: "o1" })))).toContain("orders");
    const quote = refreshed((c) => refreshFromAlarm(c, item({ quoteRequestId: "q1" })));
    expect(quote).toContain("quote-requests");
    expect(quote).not.toContain("orders");
  });

  it("끊겼다 다시 붙으면 주문·견적·알림을 모두 한 번 다시 읽는다", () => {
    const keys = refreshed((c) => refreshAfterReconnect(c));
    expect(keys).toEqual(expect.arrayContaining(["orders", "quote-requests"]));
  });
});
