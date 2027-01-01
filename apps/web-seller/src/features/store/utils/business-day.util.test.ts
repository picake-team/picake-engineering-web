import { describe, expect, it } from "vitest";
import type { StoreBusinessCalendarDto } from "@/apps/web-seller/features/store/types/store.dto";
import {
  dayMark,
  effectiveRule,
  hoursRangeError,
} from "@/apps/web-seller/features/store/utils/business-day.util";

// 2026-11-08은 일요일
const cal: StoreBusinessCalendarDto = {
  weeklyClosedWeekdays: [0],
  standardOpenTime: "10:00",
  standardCloseTime: "19:00",
  dayOverrides: [{ date: "2026-11-17", isOpen: true, openTime: "15:00", closeTime: "19:00" }],
};

describe("날짜별 영업", () => {
  it("쉬는 요일·그날만 바꾼 날·평일", () => {
    expect(effectiveRule("2026-11-08", cal)).toMatchObject({ isOpen: false, overridden: false });
    expect(effectiveRule("2026-11-17", cal)).toEqual({
      isOpen: true,
      start: "15:00",
      end: "19:00",
      overridden: true,
    });
    expect(dayMark("2026-11-08", cal)).toBe("closed");
    expect(dayMark("2026-11-17", cal)).toBe("changed");
    expect(dayMark("2026-11-18", cal)).toBeNull();
  });

  it("요일마다 다른 시간은 그날만 바꾼 것·쉬는 요일 다음으로 본다", () => {
    const weekend: StoreBusinessCalendarDto = {
      ...cal,
      weekdayHours: [0, 2, 6].map((weekday) => ({
        weekday,
        openTime: "12:00",
        closeTime: "16:00",
      })),
    };
    // 2026-11-21은 토요일, 11-17은 화요일(그날만 바꿈), 11-22는 일요일(쉬는 요일)
    expect(effectiveRule("2026-11-21", weekend)).toMatchObject({ start: "12:00", end: "16:00" });
    expect(effectiveRule("2026-11-17", weekend)).toMatchObject({ start: "15:00", end: "19:00" });
    expect(effectiveRule("2026-11-22", weekend)).toMatchObject({ isOpen: false });
    expect(effectiveRule("2026-11-18", weekend)).toMatchObject({ start: "10:00", end: "19:00" });
    // 평소와 같은 시간이라 달력에 "바꿈"으로 보이지 않는다
    expect(dayMark("2026-11-21", weekend)).toBeNull();
  });

  it("시작~끝에서 고칠 것", () => {
    expect(hoursRangeError("10:00", "")).toBe("끝나는 시각을 골라 주세요");
    expect(hoursRangeError("10:00", "10:00")).not.toBeNull();
    expect(hoursRangeError("00:00", "00:00")).toBeNull();
    expect(hoursRangeError("10:00", "17:00")).toBeNull();
  });
});
