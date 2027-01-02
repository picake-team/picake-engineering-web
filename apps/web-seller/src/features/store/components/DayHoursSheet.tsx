/**
 * 고른 날만 영업 바꾸기 창(F-24). 휴대폰 캘린더·PC 캘린더가 같이 쓴다(운영자 결정 2026-11-19, 전에는 PC 캘린더에만).
 * 평소대로 · 영업(시각 고르기) · 휴무 중 하나. 저장하기 전에 그날 진행 중인 예약과 겹치는지 먼저 본다(서버도 다시 본다).
 * 날짜 칸은 캘린더에서 고른 하루로 시작하고, 명절·휴가처럼 이어지는 날은 기간으로 넓혀 한 번에 바꾼다(2027-01-02).
 */
import { useEffect, useState } from "react";
import { BottomSheet } from "@/apps/web-seller/common/ui/Sheet";
import { Button, ButtonPair } from "@/apps/web-seller/common/ui/Button";
import { ChoiceGrid } from "@/apps/web-seller/common/ui/Choice";
import { DateRangeSheet } from "@/apps/web-seller/common/ui/DateRangeSheet";
import { PickerButton } from "@/apps/web-seller/common/ui/Field";
import { TimeBox, TimeSlotSheet } from "@/apps/web-seller/common/ui/TimeSlotSheet";
import {
  dateKeysBetween,
  formatKeyMonthDayWeek,
} from "@/apps/web-seller/common/utils/kst-date.util";
import type { StoreBusinessCalendarDto } from "@/apps/web-seller/features/store/types/store.dto";
import type { OrderResponseDto } from "@/apps/web-seller/features/order/types/order.dto";
import { useUpdateStoreBusinessCalendar } from "@/apps/web-seller/features/store/hooks/mutations/useStoreMutation";
import { useFetchFreshBusinessCalendar } from "@/apps/web-seller/features/store/hooks/queries/useStoreQuery";
import { useAlertStore } from "@/apps/web-seller/common/store/alert.store";
import {
  findCalendarOrderConflicts,
  formatCalendarConflictMessage,
} from "@/apps/web-seller/features/store/utils/store-calendar-conflict.util";
import {
  calendarWithDays,
  dayHoursTimeError,
  draftForDay,
  openingHoursFor,
  usualHoursText,
  type DayHoursDraft,
  type DayHoursMode,
} from "@/apps/web-seller/features/store/utils/day-hours.util";

const MODES: { value: DayHoursMode; label: string }[] = [
  { value: "base", label: "평소대로" },
  { value: "open", label: "영업" },
  { value: "closed", label: "휴무" },
];

export function DayHoursSheet({
  open,
  onClose,
  storeId,
  dateKey,
  calendar,
  ordersByDay,
}: {
  open: boolean;
  onClose: () => void;
  storeId: string;
  /** 캘린더에서 고른 날 */
  dateKey: string;
  calendar: StoreBusinessCalendarDto;
  /** 보고 있는 달의 날짜별 픽업 Picake 주문(겹침 확인). 다른 달까지 바꾸면 그달 예약은 서버가 본다 */
  ordersByDay: Record<string, OrderResponseDto[] | undefined>;
}) {
  const save = useUpdateStoreBusinessCalendar();
  const [range, setRange] = useState({ from: dateKey, to: dateKey });
  const [draft, setDraft] = useState<DayHoursDraft>(() => draftForDay(calendar, dateKey));
  const [picking, setPicking] = useState<"dates" | "start" | "end" | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);

  // 열 때마다 고른 날 하루, 그날 지금 영업으로 다시 시작
  useEffect(() => {
    if (!open) return;
    setRange({ from: dateKey, to: dateKey });
    setDraft(draftForDay(calendar, dateKey));
    setConflict(null);
  }, [open, calendar, dateKey]);

  const oneDay = range.from === range.to;
  const dateKeys = dateKeysBetween(range.from, range.to);
  const timeError = dayHoursTimeError(draft);

  const fetchFresh = useFetchFreshBusinessCalendar(storeId);
  const [checking, setChecking] = useState(false);
  const submit = async () => {
    if (timeError || checking) return;
    // 저장 직전 서버의 지금 달력 위에 고른 날만 바꾼다(다른 기기에서 바꾼 쉬는 요일·날을 되돌리지 않게)
    setChecking(true);
    let fresh: StoreBusinessCalendarDto;
    try {
      fresh = await fetchFresh();
    } catch {
      useAlertStore.getState().addAlert({
        severity: "error",
        message: "영업시간을 불러오지 못했어요. 잠시 뒤 다시 저장해 주세요",
      });
      return;
    } finally {
      setChecking(false);
    }
    const next = calendarWithDays(fresh, dateKeys, draft);
    const conflicts = findCalendarOrderConflicts(
      next,
      dateKeys.flatMap((key) => ordersByDay[key] ?? []),
    );
    if (conflicts.length > 0) {
      setConflict(formatCalendarConflictMessage(conflicts));
      return;
    }
    save.mutate({ storeId, request: next }, { onSuccess: onClose });
  };

  return (
    <>
      <BottomSheet
        open={open && picking === null}
        onClose={onClose}
        dismissible={!save.isPending}
        title="영업 바꾸기"
        description={usualHoursText(dateKeys, calendar)}
        footer={
          <ButtonPair>
            <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
              돌아가기
            </Button>
            <Button
              onClick={() => void submit()}
              loading={save.isPending || checking}
              disabled={Boolean(timeError)}
            >
              저장하기
            </Button>
          </ButtonPair>
        }
      >
        <div className="flex flex-col gap-4">
          <PickerButton
            value={
              oneDay
                ? `${formatKeyMonthDayWeek(range.from)} 하루`
                : `${formatKeyMonthDayWeek(range.from)} ~ ${formatKeyMonthDayWeek(range.to)}`
            }
            onClick={() => setPicking("dates")}
          />
          <ChoiceGrid
            label={oneDay ? "이날 영업" : "이 기간 영업"}
            options={MODES}
            selected={[draft.mode]}
            onToggle={(v) => {
              setConflict(null);
              setDraft({
                ...draft,
                mode: v,
                // "영업"을 처음 고르면 그 요일의 평소 시각으로 시작(쉬는 요일이면 매주 영업시간)
                ...(v === "open" && draft.mode !== "open"
                  ? openingHoursFor(dateKeys, calendar)
                  : {}),
              });
            }}
          />
          {draft.mode === "open" ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <TimeBox label="시작" value={draft.start} onClick={() => setPicking("start")} />
                <span className="text-ink-900">~</span>
                <TimeBox
                  label="끝"
                  value={draft.end}
                  invalid={Boolean(timeError)}
                  onClick={() => setPicking("end")}
                />
              </div>
              {timeError ? (
                <p role="alert" className="text-caption font-semibold text-brand-ink">
                  {timeError}
                </p>
              ) : draft.start === "00:00" && draft.end === "00:00" ? (
                <p className="text-caption text-ink-600">00:00 ~ 00:00은 하루 종일이에요</p>
              ) : null}
            </div>
          ) : null}
          {conflict ? (
            <p
              role="alert"
              className="whitespace-pre-line text-caption font-semibold text-brand-ink"
            >
              {conflict}
            </p>
          ) : null}
        </div>
      </BottomSheet>
      <DateRangeSheet
        open={open && picking === "dates"}
        onClose={() => setPicking(null)}
        title="날짜 고르기"
        applyLabel="이 기간으로"
        start={range.from}
        // 하루만 고른 채 열면 끝나는 날만 누르면 되게 비워 둔다
        end={oneDay ? undefined : range.to}
        onApply={(from, to) => {
          setConflict(null);
          setRange({ from, to });
          setPicking(null);
        }}
      />
      <TimeSlotSheet
        open={open && (picking === "start" || picking === "end")}
        title={picking === "end" ? "끝나는 시각" : "시작 시각"}
        value={picking === "end" ? draft.end : draft.start}
        // 영업시간 화면과 같게: 끝나는 시각은 시작보다 늦은 것만
        after={picking === "end" && draft.start !== "00:00" ? draft.start : undefined}
        onPick={(t) => {
          setConflict(null);
          setDraft(picking === "end" ? { ...draft, end: t } : { ...draft, start: t });
        }}
        onClose={() => setPicking(null)}
      />
    </>
  );
}
