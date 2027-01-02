import { describe, expect, it } from "vitest";
import type { StoreBusinessCalendarDto } from "@/apps/web-seller/features/store/types/store.dto";
import {
  calendarWithDay,
  calendarWithDays,
  dayHoursTimeError,
  draftForDay,
  openingHoursFor,
  usualHoursText,
} from "./day-hours.util";

// 일요일(0) 휴무, 평소 10:00~20:00. 2026-11-22는 일요일, 2026-11-24는 화요일
const cal: StoreBusinessCalendarDto = {
  weeklyClosedWeekdays: [0],
  standardOpenTime: "10:00",
  standardCloseTime: "20:00",
  dayOverrides: [{ date: "2026-11-25", isOpen: false }],
};

describe("그날만 영업 바꾸기", () => {
  it("창을 열면 그날 지금 영업으로 시작한다", () => {
    expect(draftForDay(cal, "2026-11-24")).toEqual({ mode: "base", start: "10:00", end: "20:00" });
    expect(draftForDay(cal, "2026-11-25")).toMatchObject({ mode: "closed" });
  });

  it("평소와 다르면 그날만 바꾼 것으로 넣는다", () => {
    const next = calendarWithDay(cal, "2026-11-24", { mode: "open", start: "09:00", end: "21:00" });
    expect(next.dayOverrides).toContainEqual({
      date: "2026-11-24",
      isOpen: true,
      openTime: "09:00",
      closeTime: "21:00",
    });
    // 다른 날 바꾼 것과 매주 규칙은 그대로
    expect(next.dayOverrides).toContainEqual({ date: "2026-11-25", isOpen: false });
    expect(next.weeklyClosedWeekdays).toEqual([0]);
    expect(next.standardOpenTime).toBe("10:00");
  });

  it("요일마다 다른 시간은 그대로 두고, 그 요일의 평소 시간과 견준다", () => {
    const weekdayHours = [{ weekday: 2, openTime: "12:00", closeTime: "18:00" }];
    const withTuesday = { ...cal, weekdayHours };
    expect(draftForDay(withTuesday, "2026-11-24")).toEqual({
      mode: "base",
      start: "12:00",
      end: "18:00",
    });
    const same = calendarWithDay(withTuesday, "2026-11-24", {
      mode: "open",
      start: "12:00",
      end: "18:00",
    });
    expect(same).toEqual(withTuesday);
    const changed = calendarWithDay(withTuesday, "2026-11-24", {
      mode: "open",
      start: "10:00",
      end: "20:00",
    });
    expect(changed.weekdayHours).toEqual(weekdayHours);
    expect(changed.dayOverrides.map((day) => day.date)).toEqual(["2026-11-24", "2026-11-25"]);
  });

  it("쉬는 요일에 그날만 연다", () => {
    const next = calendarWithDay(cal, "2026-11-22", { mode: "open", start: "10:00", end: "20:00" });
    expect(next.dayOverrides).toContainEqual({
      date: "2026-11-22",
      isOpen: true,
      openTime: "10:00",
      closeTime: "20:00",
    });
  });

  it("평소대로·평소와 같은 값이면 바꾼 것을 지운다", () => {
    const back = calendarWithDay(cal, "2026-11-25", { mode: "base", start: "10:00", end: "20:00" });
    expect(back.dayOverrides.find((d) => d.date === "2026-11-25")).toBeUndefined();
    const same = calendarWithDay(cal, "2026-11-24", { mode: "open", start: "10:00", end: "20:00" });
    expect(same.dayOverrides.find((d) => d.date === "2026-11-24")).toBeUndefined();
    const closedSunday = calendarWithDay(cal, "2026-11-22", {
      mode: "closed",
      start: "10:00",
      end: "20:00",
    });
    expect(closedSunday.dayOverrides.find((d) => d.date === "2026-11-22")).toBeUndefined();
  });

  // 2026-11-21(토) ~ 11-24(화). 22일은 원래 쉬는 일요일, 25일은 따로 휴무로 바꿔 둔 날
  const days = ["2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24"];

  it("여러 날 휴무: 원래 쉬는 요일은 따로 남기지 않고, 고르지 않은 날은 그대로", () => {
    const next = calendarWithDays(cal, days, { mode: "closed", start: "10:00", end: "20:00" });
    expect(next.dayOverrides).toEqual([
      { date: "2026-11-21", isOpen: false },
      { date: "2026-11-23", isOpen: false },
      { date: "2026-11-24", isOpen: false },
      { date: "2026-11-25", isOpen: false },
    ]);
    expect(next.weeklyClosedWeekdays).toEqual([0]);
    // 받은 달력은 바꾸지 않는다
    expect(cal.dayOverrides).toEqual([{ date: "2026-11-25", isOpen: false }]);
  });

  it("여러 날 평소대로: 그 기간에 바꾼 것만 지운다", () => {
    const closed = calendarWithDays(cal, days, { mode: "closed", start: "10:00", end: "20:00" });
    const back = calendarWithDays(closed, days, { mode: "base", start: "10:00", end: "20:00" });
    expect(back).toEqual(cal);
  });

  it("여러 날 영업: 쉬는 요일도 열고, 평소와 같은 날은 바꾼 것으로 남기지 않는다", () => {
    const next = calendarWithDays(cal, days, { mode: "open", start: "10:00", end: "20:00" });
    expect(next.dayOverrides).toEqual([
      { date: "2026-11-22", isOpen: true, openTime: "10:00", closeTime: "20:00" },
      { date: "2026-11-25", isOpen: false },
    ]);
  });

  it("영업을 고르면 처음 여는 날의 평소 시각으로 시작한다", () => {
    const withMonday = {
      ...cal,
      weekdayHours: [{ weekday: 1, openTime: "12:00", closeTime: "18:00" }],
    };
    // 일요일(쉬는 날)부터 고르면 월요일 시각
    expect(openingHoursFor(["2026-11-22", "2026-11-23"], withMonday)).toEqual({
      start: "12:00",
      end: "18:00",
    });
    expect(openingHoursFor(["2026-11-22"], cal)).toEqual({ start: "10:00", end: "20:00" });
  });

  it("평소 영업 한 줄은 고른 날이 모두 같을 때만", () => {
    expect(usualHoursText(["2026-11-24"], cal)).toBe("평소 10:00~20:00");
    expect(usualHoursText(["2026-11-22"], cal)).toBe("평소 쉬는 날");
    expect(usualHoursText(["2026-11-23", "2026-11-24"], cal)).toBe("평소 10:00~20:00");
    expect(usualHoursText(days, cal)).toBeNull();
  });

  it("끝이 시작보다 이르면 막고, 00:00~00:00은 하루 종일", () => {
    expect(dayHoursTimeError({ mode: "open", start: "20:00", end: "10:00" })).not.toBeNull();
    expect(dayHoursTimeError({ mode: "open", start: "00:00", end: "00:00" })).toBeNull();
    expect(dayHoursTimeError({ mode: "closed", start: "20:00", end: "10:00" })).toBeNull();
  });
});
