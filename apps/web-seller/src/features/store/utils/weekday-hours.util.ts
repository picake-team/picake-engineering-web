/**
 * 요일마다 다른 영업시간(2027-01-02, 주말만 일찍 닫는 가게). 저장은 요일마다 하나씩이고, 화면은 같은 시간끼리 묶은
 * "다른 시간인 요일"로 보인다. 네이버 스마트플레이스·배민 사장님도 평일과 주말을 나눠 받는다.
 */
import { weekdayLabel } from "@/apps/web-seller/common/utils/kst-date.util";
import type { StoreWeekdayHoursDto } from "@/apps/web-seller/features/store/types/store.dto";
import { formatHoursRange } from "@/apps/web-seller/features/store/utils/business-day.util";

export interface HoursRange {
  start: string;
  end: string;
}
export interface WeekdayHoursGroup extends HoursRange {
  days: number[];
}

export const ALL_WEEKDAYS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];
const WEEKEND = [6, 0];

/** 저장된 요일별 시간을 같은 시간끼리 묶는다 */
export function groupWeekdayHours(
  hours: readonly StoreWeekdayHoursDto[] | undefined,
): WeekdayHoursGroup[] {
  const groups = new Map<string, WeekdayHoursGroup>();
  for (const { weekday, openTime, closeTime } of hours ?? []) {
    const key = `${openTime}~${closeTime}`;
    const days = groups.get(key)?.days ?? [];
    groups.set(key, { days: [...days, weekday], start: openTime, end: closeTime });
  }
  return [...groups.values()];
}

export const toWeekdayHours = (groups: readonly WeekdayHoursGroup[]): StoreWeekdayHoursDto[] =>
  groups
    .flatMap(({ days, start, end }) =>
      days.map((weekday) => ({ weekday, openTime: start, closeTime: end })),
    )
    .sort((a, b) => a.weekday - b.weekday);

/** 쉬는 요일을 묶음에서 뺀다. 그래서 비게 된 묶음은 없앤다(요일을 고르는 중이라 처음부터 빈 묶음은 둔다) */
export const withoutClosedDays = (
  groups: readonly WeekdayHoursGroup[],
  closed: readonly number[],
): WeekdayHoursGroup[] =>
  groups.flatMap((group) => {
    const days = group.days.filter((day) => !closed.includes(day));
    return days.length > 0 || group.days.length === 0 ? [{ ...group, days }] : [];
  });

/** 묶음 하나에 요일을 넣거나 뺀다. 요일은 한 묶음에만 있어, 다른 묶음에 있던 것은 옮겨 온다 */
export function toggleGroupDay(
  groups: readonly WeekdayHoursGroup[],
  index: number,
  day: number,
): WeekdayHoursGroup[] {
  const group = groups[index];
  const days = group.days.includes(day)
    ? group.days.filter((d) => d !== day)
    : [...group.days, day];
  return groups.flatMap((other, i) =>
    i === index ? [{ ...group, days }] : withoutClosedDays([other], [day]),
  );
}

/** 새 묶음: 아직 안 나눈 주말부터, 시간은 지금 영업시간에서 시작 */
export const newWeekdayHoursGroup = (
  base: HoursRange,
  freeDays: readonly number[],
): WeekdayHoursGroup => ({
  days: WEEKEND.filter((day) => freeDays.includes(day)),
  start: base.start,
  end: base.end,
});

/** 월요일부터 "토·일요일" */
const weekdayNames = (days: readonly number[]): string =>
  `${[...days]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map(weekdayLabel)
    .join("·")}요일`;

/** "11:00~19:00 · 토·일요일 10:00~17:00" */
export const weeklyHoursText = (
  { start, end }: HoursRange,
  groups: readonly WeekdayHoursGroup[],
): string =>
  [
    formatHoursRange(start, end),
    ...groups
      .filter((group) => group.days.length > 0)
      .map((group) => `${weekdayNames(group.days)} ${formatHoursRange(group.start, group.end)}`),
  ].join(" · ");
