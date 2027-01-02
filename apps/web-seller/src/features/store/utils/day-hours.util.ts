/**
 * 고른 날만 영업 바꾸기(F-24). 휴대폰 캘린더와 PC 캘린더가 같이 쓴다(운영자 결정 2026-11-19 "휴대폰에도").
 * 예전 PC 캘린더(StoreCalendarPage)의 규칙 그대로: 평소와 같으면 바꾼 것을 지우고, 다르면 그날만 바꾼 것으로 둔다.
 * 명절·여름 휴가처럼 이어지는 날은 한 번에 바꾼다(2027-01-02, 전에는 하루씩).
 */
import type { StoreBusinessCalendarDto } from "@/apps/web-seller/features/store/types/store.dto";
import {
  baseRule,
  effectiveRule,
  formatHoursRange,
  hoursRangeError,
} from "@/apps/web-seller/features/store/utils/business-day.util";

export type DayHoursMode = "base" | "open" | "closed";

export interface DayHoursDraft {
  mode: DayHoursMode;
  start: string;
  end: string;
}

/** 창을 열 때 그날 지금 영업 */
export function draftForDay(cal: StoreBusinessCalendarDto, dateKey: string): DayHoursDraft {
  const r = effectiveRule(dateKey, cal);
  if (!r.overridden) return { mode: "base", start: r.start, end: r.end };
  return { mode: r.isOpen ? "open" : "closed", start: r.start, end: r.end };
}

/** 저장할 달력: 그날만 바꾼 것을 넣거나(다르면) 지운다(평소와 같으면) */
export function calendarWithDay(
  cal: StoreBusinessCalendarDto,
  dateKey: string,
  draft: DayHoursDraft,
): StoreBusinessCalendarDto {
  const base = baseRule(dateKey, cal);
  const isOpen = draft.mode === "base" ? base.isOpen : draft.mode === "open";
  const start = draft.mode === "open" ? draft.start : base.start;
  const end = draft.mode === "open" ? draft.end : base.end;
  const sameAsBase =
    draft.mode === "base" ||
    (isOpen === base.isOpen && (!isOpen || (start === base.start && end === base.end)));
  const others = cal.dayOverrides.filter((day) => day.date !== dateKey);
  if (sameAsBase) return { ...cal, dayOverrides: others };
  const changed = {
    date: dateKey,
    isOpen,
    ...(isOpen ? { openTime: start, closeTime: end } : {}),
  };
  return {
    ...cal,
    dayOverrides: [...others, changed].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/** 저장할 달력: 여러 날을 같은 영업으로(평소와 같은 날은 바꾼 것을 지운다) */
export function calendarWithDays(
  cal: StoreBusinessCalendarDto,
  dateKeys: readonly string[],
  draft: DayHoursDraft,
): StoreBusinessCalendarDto {
  return dateKeys.reduce((next, dateKey) => calendarWithDay(next, dateKey, draft), cal);
}

/** "영업"을 고를 때 처음 넣을 시각: 고른 날 가운데 처음 여는 날의 평소 시각(모두 쉬는 요일이면 매주 영업시간) */
export function openingHoursFor(
  dateKeys: readonly string[],
  cal: StoreBusinessCalendarDto,
): Pick<DayHoursDraft, "start" | "end"> {
  const rules = dateKeys.map((dateKey) => baseRule(dateKey, cal));
  const { start, end } = rules.find((rule) => rule.isOpen) ?? rules[0];
  return { start, end };
}

/** 고른 날의 평소 영업 한 줄. 요일마다 다르면 null(한 줄로 말할 수 없음) */
export function usualHoursText(
  dateKeys: readonly string[],
  cal: StoreBusinessCalendarDto,
): string | null {
  const texts = new Set(
    dateKeys.map((dateKey) => {
      const { isOpen, start, end } = baseRule(dateKey, cal);
      return isOpen ? `평소 ${formatHoursRange(start, end)}` : "평소 쉬는 날";
    }),
  );
  return texts.size === 1 ? [...texts][0] : null;
}

export const dayHoursTimeError = (draft: DayHoursDraft): string | null =>
  draft.mode === "open" ? hoursRangeError(draft.start, draft.end) : null;
