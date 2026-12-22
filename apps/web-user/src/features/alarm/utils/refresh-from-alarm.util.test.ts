import { describe, expect, it, vi } from "vitest";
import {
  refreshAfterReconnect,
  refreshFromAlarm,
} from "@/apps/web-user/features/alarm/utils/refresh-from-alarm.util";
import type { AlarmNotificationItem } from "@/apps/web-user/features/alarm/types/alarm.type";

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
