/**
 * 그날만 영업 바꾸기(F-24). 휴대폰 캘린더와 PC 캘린더가 같이 쓴다(운영자 결정 2026-11-19 "휴대폰에도").
 * 예전 PC 캘린더(StoreCalendarPage)의 규칙 그대로: 평소와 같으면 바꾼 것을 지우고, 다르면 그날만 바꾼 것으로 둔다.
 */
import type { StoreBusinessCalendarDto } from "@/apps/web-seller/features/store/types/store.dto";
import {
  baseRule,
  effectiveRule,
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

export const dayHoursTimeError = (draft: DayHoursDraft): string | null =>
  draft.mode === "open" ? hoursRangeError(draft.start, draft.end) : null;
