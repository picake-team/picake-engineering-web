import { describe, expect, it } from "vitest";
import {
  groupWeekdayHours,
  newWeekdayHoursGroup,
  toggleGroupDay,
  toWeekdayHours,
  weeklyHoursText,
  withoutClosedDays,
  type WeekdayHoursGroup,
} from "@/apps/web-seller/features/store/utils/weekday-hours.util";

const SUN = { weekday: 0, openTime: "10:00", closeTime: "17:00" };
const WED = { weekday: 3, openTime: "13:00", closeTime: "19:00" };
const SAT = { weekday: 6, openTime: "10:00", closeTime: "17:00" };
const weekend: WeekdayHoursGroup = { days: [0, 6], start: "10:00", end: "17:00" };
const wednesday: WeekdayHoursGroup = { days: [3], start: "13:00", end: "19:00" };

describe("다른 시간인 요일", () => {
  it("저장된 요일을 같은 시간끼리 묶고, 그대로 되돌린다", () => {
    expect(groupWeekdayHours([SUN, WED, SAT])).toEqual([weekend, wednesday]);
    expect(toWeekdayHours([weekend, wednesday])).toEqual([SUN, WED, SAT]);
    expect(groupWeekdayHours(undefined)).toEqual([]);
  });

  it("새 묶음은 아직 안 나눈 주말부터, 지금 영업시간으로 시작한다", () => {
    const base = { start: "11:00", end: "19:00" };
    expect(newWeekdayHoursGroup(base, [0, 2, 3, 6])).toEqual({ ...base, days: [6, 0] });
    expect(newWeekdayHoursGroup(base, [2, 6])).toEqual({ ...base, days: [6] });
    expect(newWeekdayHoursGroup(base, [2, 3])).toEqual({ ...base, days: [] });
  });

  it("요일은 한 묶음에만 있다: 다른 묶음에서 고르면 옮겨 오고, 비게 된 묶음은 없어진다", () => {
    expect(toggleGroupDay([weekend, wednesday], 1, 6)).toEqual([
      { ...weekend, days: [0] },
      { ...wednesday, days: [3, 6] },
    ]);
    expect(toggleGroupDay([weekend, wednesday], 0, 3)).toEqual([{ ...weekend, days: [0, 6, 3] }]);
    // 내 묶음에서 마지막 요일을 빼면 묶음은 남는다(요일을 고르라고 알린다)
    expect(toggleGroupDay([weekend, wednesday], 1, 3)[1]).toEqual({ ...wednesday, days: [] });
  });

  it("쉬는 요일로 바꾼 날은 빠지고, 고르는 중인 빈 묶음은 둔다", () => {
    const picking = { ...weekend, days: [] };
    expect(withoutClosedDays([weekend, wednesday, picking], [3, 6])).toEqual([
      { ...weekend, days: [0] },
      picking,
    ]);
  });

  it("한 줄 글은 월요일부터, 하루 종일도 말로", () => {
    expect(weeklyHoursText({ start: "11:00", end: "19:00" }, [weekend, wednesday])).toBe(
      "11:00~19:00 · 토·일요일 10:00~17:00 · 수요일 13:00~19:00",
    );
    expect(weeklyHoursText({ start: "00:00", end: "00:00" }, [])).toBe("하루 종일");
  });
});
