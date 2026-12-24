import { afterEach, describe, expect, it } from "vitest";
import { fromKstWall, toKstWall } from "./kst-wall.util";

const DEVICE_ZONE = process.env.TZ;
afterEach(() => {
  process.env.TZ = DEVICE_ZONE;
});

describe.each([
  ["Asia/Seoul", 10],
  ["Asia/Shanghai", 9],
  ["America/Los_Angeles", 17],
  ["Pacific/Kiritimati", 15],
  ["UTC", 1],
])("기기 시간대 %s", (zone, deviceHour) => {
  it("받은 시각은 한국 시계로 보이고, 고른 한국 시각은 그대로 실제 시각이 된다", () => {
    process.env.TZ = zone;
    // 2026-12-24(목) 오전 10시(한국)
    const iso = "2026-12-24T01:00:00.000Z";
    expect(new Date(iso).getHours()).toBe(deviceHour);
    const wall = toKstWall(iso);
    expect([wall.getFullYear(), wall.getMonth() + 1, wall.getDate()]).toEqual([2026, 12, 24]);
    expect([wall.getDay(), wall.getHours(), wall.getMinutes()]).toEqual([4, 10, 0]);
    expect(fromKstWall(wall).toISOString()).toBe(iso);
  });
});
