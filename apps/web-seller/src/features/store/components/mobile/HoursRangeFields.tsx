/**
 * 영업시간 한 줄(시작 ~ 끝)과 30분 간격 창. 영업시간 화면의 기본 시간과 "다른 시간인 요일"이 같이 쓴다.
 * 시작을 고르면 끝나는 시각이 비었거나(하루 종일) 더 이를 때 끝 창까지 이어서 연다.
 */
import { useState } from "react";
import { TimeBox, TimeSlotSheet } from "@/apps/web-seller/common/ui/TimeSlotSheet";
import { hoursRangeError } from "@/apps/web-seller/features/store/utils/business-day.util";
import type { HoursRange } from "@/apps/web-seller/features/store/utils/weekday-hours.util";

export function HoursRangeFields({
  value: { start, end },
  onChange,
  name = "",
}: {
  value: HoursRange;
  onChange: (next: HoursRange) => void;
  /** 화면 읽기 프로그램용 앞말(예: "다른 시간") */
  name?: string;
}) {
  const [picking, setPicking] = useState<"start" | "end" | null>(null);
  const error = hoursRangeError(start, end);
  const allDay = start === "00:00" && end === "00:00";

  const pickStart = (next: string) => {
    const askEnd = end <= next && next !== "00:00";
    onChange({ start: next, end: askEnd ? "" : end });
    // 시작 창이 닫힌 다음에 연다
    if (askEnd) window.setTimeout(() => setPicking("end"), 0);
  };
  // 처음 값(하루 종일)에서는 00:00이 아니라 흔한 여는·닫는 시각 근처부터
  const openAt =
    picking === "start" && allDay
      ? "10:00"
      : picking === "end" && error && start < "16:00"
        ? "18:30"
        : undefined;

  return (
    <>
      <div className="flex items-center gap-3">
        <TimeBox label={`${name} 시작`.trim()} value={start} onClick={() => setPicking("start")} />
        <span className="text-ink-900">~</span>
        <TimeBox
          label={`${name} 끝`.trim()}
          value={end}
          invalid={error !== null}
          onClick={() => setPicking("end")}
        />
      </div>
      {error ? (
        <p role="alert" className="-mt-1 text-caption font-semibold text-brand-ink">
          {error}
        </p>
      ) : allDay ? (
        <p className="-mt-1 text-caption text-ink-600">00:00 ~ 00:00은 하루 종일이에요</p>
      ) : null}
      <TimeSlotSheet
        open={picking !== null}
        title={picking === "end" ? "끝나는 시각" : "시작 시각"}
        value={picking === "end" ? end : start}
        after={picking === "end" && start !== "00:00" ? start : undefined}
        openAt={openAt}
        onPick={(time) => (picking === "end" ? onChange({ start, end: time }) : pickStart(time))}
        onClose={() => setPicking(null)}
      />
    </>
  );
}
