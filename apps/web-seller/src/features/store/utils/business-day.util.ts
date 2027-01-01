/**
 * 휴대폰 캘린더(SC-79)와 영업시간(SC-81)의 날짜별 영업 계산.
 * 그날만 바꾼 것(dayOverrides, 캘린더의 "영업 바꾸기" 창 DayHoursSheet) → 쉬는 요일 → 요일마다 다른 시간 → 기본 영업시간 순서로 본다.
 * 00:00~00:00은 하루 전체. 서버(store-business-calendar.util)·손님 웹과 같은 규칙이라 고치면 같이 고친다.
 */
import { weekdayOfKey } from "@/apps/web-seller/common/utils/kst-date.util";
import type { StoreBusinessCalendarDto } from "@/apps/web-seller/features/store/types/store.dto";
import {
  defaultBusinessCalendarDto,
  isFullDayBusinessWindow,
} from "@/apps/web-seller/features/store/utils/store-calendar.util";

export interface DayRule {
  isOpen: boolean;
  start: string;
  end: string;
}

export function calendarOrDefault(
  cal: StoreBusinessCalendarDto | undefined,
): StoreBusinessCalendarDto {
  return cal ?? defaultBusinessCalendarDto();
}

/** 매주 정한 것(쉬는 요일·요일마다 다른 시간·기본 영업시간)으로 본 그날 영업 */
export function baseRule(dateKey: string, cal: StoreBusinessCalendarDto): DayRule {
  const weekday = weekdayOfKey(dateKey);
  const own = cal.weekdayHours?.find((hours) => hours.weekday === weekday);
  return {
    isOpen: !cal.weeklyClosedWeekdays.includes(weekday),
    start: own?.openTime ?? cal.standardOpenTime,
    end: own?.closeTime ?? cal.standardCloseTime,
  };
}

/** 그날 실제 영업(그날만 바꾼 것이 있으면 그것) */
export function effectiveRule(
  dateKey: string,
  cal: StoreBusinessCalendarDto,
): DayRule & { overridden: boolean } {
  const base = baseRule(dateKey, cal);
  const o = cal.dayOverrides.find((d) => d.date === dateKey);
  if (!o) return { ...base, overridden: false };
  if (o.isOpen && o.openTime && o.closeTime) {
    return { isOpen: true, start: o.openTime, end: o.closeTime, overridden: true };
  }
  return { ...base, isOpen: false, overridden: true };
}

export function formatHoursRange(start: string, end: string): string {
  return isFullDayBusinessWindow(start, end) ? "하루 종일" : `${start}~${end}`;
}

/** 시작~끝에서 고칠 것. 00:00~00:00은 하루 종일, 그 밖엔 끝이 시작보다 늦어야 한다(서버와 같다) */
export function hoursRangeError(start: string, end: string): string | null {
  if (!end) return "끝나는 시각을 골라 주세요";
  if (isFullDayBusinessWindow(start, end)) return null;
  return end <= start ? "끝나는 시각을 시작 시각보다 늦게 골라 주세요" : null;
}

/** 달력 칸 아래 표시: 쉬는 날 "휴무", 그날만 바꿔 여는 날 "바꿈" */
export function dayMark(
  dateKey: string,
  cal: StoreBusinessCalendarDto,
): "closed" | "changed" | null {
  const r = effectiveRule(dateKey, cal);
  if (!r.isOpen) return "closed";
  return r.overridden ? "changed" : null;
}
