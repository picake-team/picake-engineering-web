/**
 * 통계 화면이 숫자를 글과 막대로 바꾸는 규칙(기획 I-119 손님 탭, 주문 탭).
 */
import {
  addDaysToKey,
  daysBetweenKeys,
  isDateKey,
  mondayOfKey,
  monthStartKey,
  weekdayLabel,
  weekdayOfKey,
} from "@/apps/web-seller/common/utils/kst-date.util";
import {
  STATISTICS_ACCUMULATED_DAY_OFFSET,
  STATISTICS_DEFAULT_DAY_OFFSET,
} from "@/apps/web-seller/features/statistics/constants/statistics.constant";
import type {
  OrderInsightsResponseDto,
  OrderStatisticsHourlyDto,
  OrderStatisticsWeekdayDto,
  VisitorOverviewResponseDto,
  VisitorSource,
} from "@/apps/web-seller/features/statistics/types/statistics.dto";

export interface ChartColumn {
  /** 읽는 이름("월요일", "9시", "1월 2일") */
  name: string;
  /** 막대 아래 짧은 글자 */
  tick: string;
  value: number;
}

export interface BarRow {
  key: string;
  label: string;
  value: number;
}

export type PeriodPreset = "today" | "recent7" | "week" | "month" | "recent90";

const PRESET_RANGE: Record<PeriodPreset, (today: string) => string> = {
  today: (today) => today,
  recent7: (today) => addDaysToKey(today, STATISTICS_DEFAULT_DAY_OFFSET),
  week: (today) => mondayOfKey(today),
  month: (today) => monthStartKey(today),
  recent90: (today) => addDaysToKey(today, STATISTICS_ACCUMULATED_DAY_OFFSET),
};

/**
 * 주소에 적힌 기간. 직접 고른 기간은 start·end, 나머지는 range(없거나 모르는 값이면 오늘 포함 최근 7일).
 * 오늘이 바뀌면 고른 칩의 기간도 새 오늘로 바뀌고, 직접 고른 기간은 그대로다
 */
export function readPeriod(
  params: URLSearchParams,
  today: string,
): { preset: PeriodPreset | "custom"; start: string; end: string } {
  const start = params.get("start");
  const end = params.get("end");
  if (isDateKey(start) && isDateKey(end) && start <= end && end <= today) {
    return { preset: "custom", start, end };
  }
  const range = params.get("range");
  const presets = Object.keys(PRESET_RANGE) as PeriodPreset[];
  const preset = presets.find((name) => name === range) ?? "recent7";
  return { preset, start: PRESET_RANGE[preset](today), end: today };
}

export function formatCount(count: number, unit: string): string {
  return `${count.toLocaleString("ko-KR")}${unit}`;
}

/** 견주는 앞 기간 이름: "전날", "이전 7일" */
export function previousPeriodLabel(start: string, end: string): string {
  const days = daysBetweenKeys(start, end) + 1;
  return days === 1 ? "전날" : `이전 ${days}일`;
}

/** 가장 많은 것이 하나뿐일 때 그 자리. 없거나 여럿이면 -1(똑같은데 하나가 가장 많다고 하지 않게) */
export function soleTopIndex(values: number[]): number {
  const max = Math.max(0, ...values);
  const first = values.indexOf(max);
  return max > 0 && values.lastIndexOf(max) === first ? first : -1;
}

/** 요일 막대(일~토) */
export function weekdayColumns(rows: OrderStatisticsWeekdayDto[]): ChartColumn[] {
  return [...rows]
    .sort((a, b) => a.weekday - b.weekday)
    .map((row) => {
      const tick = weekdayLabel(row.weekday);
      return { name: `${tick}요일`, tick, value: row.total };
    });
}

/** 시간 막대(0~23시) */
export function hourlyColumns(rows: OrderStatisticsHourlyDto[]): ChartColumn[] {
  const counts = new Map(rows.map((row) => [row.hour, row.count]));
  return Array.from({ length: 24 }, (_, hour) => ({
    name: `${hour}시`,
    tick: `${hour}시`,
    value: counts.get(hour) ?? 0,
  }));
}

/** 날짜별(긴 기간은 한 주씩) 방문한 손님 막대. 이레까지는 요일로 부른다 */
export function visitorColumns({ unit, points }: VisitorOverviewResponseDto["chart"]) {
  return points.map(({ date, visitors }): ChartColumn => {
    if (unit === "DAY" && points.length <= 7) {
      const tick = weekdayLabel(weekdayOfKey(date));
      return { name: `${tick}요일`, tick, value: visitors };
    }
    const [, month, day] = date.split("-").map(Number);
    const name = `${month}월 ${day}일`;
    return {
      name: unit === "WEEK" ? `${name}부터 한 주` : name,
      tick: `${month}.${day}`,
      value: visitors,
    };
  });
}

const SOURCE_LABEL: Record<VisitorSource, string> = {
  LINK: "보낸 링크",
  HOME: "Picake 홈",
  SEARCH: "Picake 검색",
  MAP: "Picake 지도",
  OUTSIDE_SEARCH: "네이버·구글 검색",
  SAVED: "찜·최근 본 케이크",
  OTHER: "그 밖",
};

export function sourceBars(sources: VisitorOverviewResponseDto["sources"]): BarRow[] {
  return sources.map(({ source, visitors }) => ({
    key: source,
    label: SOURCE_LABEL[source],
    value: visitors,
  }));
}

/** "보낸 링크로 가장 많이 왔어요". 가장 많은 곳이 하나가 아니거나 그 밖이면 말하지 않는다 */
export function topSourceText(sources: VisitorOverviewResponseDto["sources"]): string | null {
  const top = sources[soleTopIndex(sources.map((row) => row.visitors))]?.source;
  if (!top || top === "OTHER") return null;
  return `${SOURCE_LABEL[top]}${top === "LINK" ? "로" : "에서"} 가장 많이 왔어요`;
}

/** 며칠 전에 예약하는지 막대(당일, 1~6일, 7일 이상) */
export function leadDayColumns(leadDays: number[]): ChartColumn[] {
  const last = leadDays.length - 1;
  return leadDays.map((value, days) => ({
    name: days === 0 ? "당일" : `${days}일 ${days === last ? "이상 " : ""}전`,
    tick: days === 0 ? "당일" : `${days}일${days === last ? "+" : ""}`,
    value,
  }));
}

/** "픽업 3일 전 예약이 가장 많아요" */
export function leadDayText(leadDays: number[]): string {
  const top = leadDayColumns(leadDays)[soleTopIndex(leadDays)]?.name;
  if (!top) return "픽업 며칠 전에 예약했는지";
  return `${top === "당일" ? top : `픽업 ${top}`} 예약이 가장 많아요`;
}

const CANCEL_LABEL: Record<keyof OrderInsightsResponseDto["cancels"], string> = {
  customer: "손님이 취소",
  unpaid: "입금 안 됨",
  seller: "스토어에서 취소",
  unconfirmed: "예약 확인 안 됨",
};

/** 취소한 이유, 많은 순 */
export function cancelBars(cancels: OrderInsightsResponseDto["cancels"]): BarRow[] {
  return (Object.keys(CANCEL_LABEL) as (keyof typeof CANCEL_LABEL)[])
    .map((key) => ({ key, label: CANCEL_LABEL[key], value: cancels[key] }))
    .sort((a, b) => b.value - a.value);
}

/** "손님이 취소 2건 · 입금 안 됨 1건". 하나도 없으면 흔한 두 가지를 0건으로 */
export function cancelText(cancels: OrderInsightsResponseDto["cancels"]): string {
  const bars = cancelBars(cancels);
  const canceled = bars.filter((bar) => bar.value > 0);
  return (canceled.length > 0 ? canceled : bars.slice(0, 2))
    .map((bar) => `${bar.label} ${formatCount(bar.value, "건")}`)
    .join(" · ");
}

const WEEK_ORDINALS = ["첫째", "둘째", "셋째", "넷째", "다섯째"];

/** 그 월요일이 든 주("2월 첫째 주"). 달이 걸친 주는 목요일이 든 달로 센다 */
export function weekOfMonthLabel(mondayKey: string): string {
  const [, month, day] = addDaysToKey(mondayKey, 3).split("-").map(Number);
  return `${month}월 ${WEEK_ORDINALS[Math.ceil(day / 7) - 1]} 주`;
}

/** 순위를 매긴 날("2027-01-01" → "1.1 기준") */
export function trendBasisLabel(basedOn: string): string {
  const [, month, day] = basedOn.split("-").map(Number);
  return `${month}.${day} 기준`;
}
