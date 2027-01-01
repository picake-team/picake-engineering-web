import { weekdayLabel } from "@/apps/web-seller/common/utils/kst-date.util";
import type { StoreResponseDto } from "@/apps/web-seller/features/store/types/store.dto";
import {
  groupWeekdayHours,
  weeklyHoursText,
  withoutClosedDays,
} from "@/apps/web-seller/features/store/utils/weekday-hours.util";

/** 스토어 탭 "영업시간" 한 줄: "쉬는 요일 월요일 · 11:00~19:00 · 토·일요일 10:00~17:00" */
export function businessHoursSummary(
  store: Pick<StoreResponseDto, "businessCalendar"> | undefined,
): string | undefined {
  const bc = store?.businessCalendar;
  if (!bc) return undefined;
  const closed = [...bc.weeklyClosedWeekdays]
    .sort((a, b) => a - b)
    .map((d) => `${weekdayLabel(d)}요일`);
  const hours = weeklyHoursText(
    { start: bc.standardOpenTime, end: bc.standardCloseTime },
    withoutClosedDays(groupWeekdayHours(bc.weekdayHours), bc.weeklyClosedWeekdays),
  );
  return `쉬는 요일 ${closed.length ? closed.join("·") : "없음"} · ${hours}`;
}
