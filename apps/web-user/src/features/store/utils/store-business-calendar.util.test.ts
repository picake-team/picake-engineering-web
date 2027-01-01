import { describe, expect, it } from "vitest";

import type { StoreBusinessCalendar } from "@/apps/web-user/features/store/types/store.type";
import {
  getEffectiveSeoulDayOpenMinuteRange,
  getNextStoreOpenLabel,
  isStoreOpenForPickupNow,
  isStoreOpenOnSeoulCalendarDay,
  storeCalendarOverlapsMapPickupHalfDay,
} from "./store-business-calendar.util";

/** 서울 시각으로 만든 순간 */
const kst = (s: string) => new Date(`${s}+09:00`);

// 2026-11-19는 목요일
const calendar = (over: Partial<StoreBusinessCalendar> = {}): StoreBusinessCalendar => ({
  weeklyClosedWeekdays: [1], // 월요일 휴무
  standardOpenTime: "11:00",
  standardCloseTime: "20:00",
  dayOverrides: [],
  ...over,
});

describe("getNextStoreOpenLabel (기획 I-01 문의 창·채팅방 영업시간 밖 줄)", () => {
  it("영업 중이면 null", () => {
    expect(getNextStoreOpenLabel(calendar(), kst("2026-11-19T14:00:00"))).toBeNull();
  });

  it("오늘 열기 전이면 오늘 여는 시각", () => {
    expect(getNextStoreOpenLabel(calendar(), kst("2026-11-19T09:30:00"))).toBe(
      "오늘 오전 11시부터",
    );
  });

  it("닫은 뒤면 내일 여는 시각", () => {
    expect(getNextStoreOpenLabel(calendar(), kst("2026-11-19T21:00:00"))).toBe(
      "내일 오전 11시부터",
    );
  });

  it("휴무일을 건너뛰고 그 다음 여는 날(날짜·요일)", () => {
    // 일요일 밤 → 월요일 휴무 → 화요일
    expect(getNextStoreOpenLabel(calendar(), kst("2026-11-22T21:00:00"))).toBe(
      "11월 24일(화) 오전 11시부터",
    );
  });

  it("날짜별 예외(임시 휴무·다른 시간)를 따른다", () => {
    const c = calendar({
      dayOverrides: [
        { date: "2026-11-20", isOpen: false },
        { date: "2026-11-21", isOpen: true, openTime: "13:30", closeTime: "18:00" },
      ],
    });
    expect(getNextStoreOpenLabel(c, kst("2026-11-19T21:00:00"))).toBe(
      "11월 21일(토) 오후 1시 30분부터",
    );
  });

  it("하루 전체 영업 가게는 시각 없이", () => {
    const c = calendar({ standardOpenTime: "00:00", standardCloseTime: "00:00" });
    expect(getNextStoreOpenLabel(c, kst("2026-11-23T10:00:00"))).toBe("내일부터");
  });

  it("2주 안에 여는 날이 없으면 빈 글자", () => {
    const c = calendar({ weeklyClosedWeekdays: [0, 1, 2, 3, 4, 5, 6] });
    expect(getNextStoreOpenLabel(c, kst("2026-11-19T10:00:00"))).toBe("");
  });
});

describe("요일마다 다른 영업시간(2027-01-02)", () => {
  // 평일 11:00~20:00, 토 10:00~12:00, 일 10:00~16:00(11-22 하루만 13:00~18:00)
  const c = calendar({
    weekdayHours: [
      { weekday: 6, openTime: "10:00", closeTime: "12:00" },
      { weekday: 0, openTime: "10:00", closeTime: "16:00" },
    ],
    dayOverrides: [{ date: "2026-11-22", isOpen: true, openTime: "13:00", closeTime: "18:00" }],
  });
  const day = (d: number) => new Date(2026, 10, d);

  it("예약 달력은 그 요일 시간만 고르게 한다", () => {
    expect(getEffectiveSeoulDayOpenMinuteRange(c, day(21))).toEqual({
      openMin: 10 * 60,
      closeMin: 12 * 60,
    });
    expect(getEffectiveSeoulDayOpenMinuteRange(c, day(20))).toEqual({
      openMin: 11 * 60,
      closeMin: 20 * 60,
    });
    // 그날만 바꾼 것 → 쉬는 요일이 먼저
    expect(getEffectiveSeoulDayOpenMinuteRange(c, day(22))).toEqual({
      openMin: 13 * 60,
      closeMin: 18 * 60,
    });
    expect(getEffectiveSeoulDayOpenMinuteRange(c, day(23))).toBeNull();
    expect(isStoreOpenOnSeoulCalendarDay(c, day(21))).toBe(true);
    expect(isStoreOpenOnSeoulCalendarDay(c, day(23))).toBe(false);
  });

  it("지금 영업 중인지·다음에 여는 때·지도 오후 거르기도 그 시간으로 본다", () => {
    expect(isStoreOpenForPickupNow(c, kst("2026-11-21T11:59:00"))).toBe(true);
    expect(isStoreOpenForPickupNow(c, kst("2026-11-21T12:00:00"))).toBe(false);
    expect(getNextStoreOpenLabel(c, kst("2026-11-20T21:00:00"))).toBe("내일 오전 10시부터");
    expect(storeCalendarOverlapsMapPickupHalfDay(c, day(21), "morning")).toBe(true);
    expect(storeCalendarOverlapsMapPickupHalfDay(c, day(21), "afternoon")).toBe(false);
  });
});
