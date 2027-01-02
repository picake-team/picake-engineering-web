/**
 * 통계 (SC-92, 디자인 A92, 기획 I-119). 위 탭으로 손님(방문·조회) · 주문(매출) · 유행(네이버 검색)을 나눈다.
 * 기간은 손님·주문 탭이 함께 쓰고, 유행 탭에는 없다.
 * 기간은 빠른 선택(오늘·최근 7일·이번 주·이번 달·최근 90일)과 직접 고르기. 고른 기간은 늘 고르는 칸(PickerButton)에 보이고,
 * 누르면 앱 달력 창(DateRangeSheet)에서 직접 고른다(휴대폰 기본 날짜 창은 앱 디자인과 달라 쓰지 않음).
 * 탭과 기간은 주소에 둔다(?tab= ?range= 또는 ?start=&end=): 홈 줄·주간 알림에서 그 탭과 기간으로 바로 연다.
 */
import React, { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { AppScreen, BackHeader } from "@/apps/web-seller/common/ui/Screen";
import { ChipGroup, SegmentedTabs } from "@/apps/web-seller/common/ui/Choice";
import { PickerButton } from "@/apps/web-seller/common/ui/Field";
import { DateRangeSheet } from "@/apps/web-seller/common/ui/DateRangeSheet";
import { formatKeyMonthDayWeek } from "@/apps/web-seller/common/utils/kst-date.util";
import { useKstTodayKey } from "@/apps/web-seller/common/hooks/useKstTodayKey";
import { OrderStatisticsTab } from "@/apps/web-seller/features/statistics/components/OrderStatisticsTab";
import { TrendStatisticsTab } from "@/apps/web-seller/features/statistics/components/TrendStatisticsTab";
import { VisitorStatisticsTab } from "@/apps/web-seller/features/statistics/components/VisitorStatisticsTab";
import { readPeriod } from "@/apps/web-seller/features/statistics/utils/statistics-view.util";

const TABS = [
  { value: "visitors", label: "손님" },
  { value: "orders", label: "주문" },
  { value: "trend", label: "유행" },
];

export const StoreDetailStatisticsMobilePage: React.FC = () => {
  const { storeId = "" } = useParams<{ storeId: string }>();
  const [params, setParams] = useSearchParams();
  // 켜 둔 채 자정이 지나거나 다음 날 다시 열어도 "오늘"이 어제에 머물지 않게(12-23)
  const today = useKstTodayKey();
  const { preset, start, end } = readPeriod(params, today);
  const tab = TABS.find(({ value }) => value === params.get("tab"))?.value ?? TABS[0].value;
  const [sheetOpen, setSheetOpen] = useState(false);

  const setPeriod = (period: Record<string, string>) =>
    setParams({ tab, ...period }, { replace: true });
  const setTab = (next: string) => {
    const nextParams = new URLSearchParams(params);
    nextParams.set("tab", next);
    setParams(nextParams, { replace: true });
  };
  // 하루면 날짜 하나만(설명 줄이 두 줄로 꺾이지 않게)
  const periodText =
    start === end
      ? formatKeyMonthDayWeek(start)
      : `${formatKeyMonthDayWeek(start)} ~ ${formatKeyMonthDayWeek(end)}`;

  return (
    <AppScreen header={<BackHeader title="통계" />} bodyClassName="pt-2">
      <SegmentedTabs label="통계 묶음" value={tab} onChange={setTab} options={TABS} />
      {tab === "trend" ? (
        <TrendStatisticsTab />
      ) : (
        <>
          <ChipGroup
            scroll
            label="기간"
            value={preset}
            // 직접 고르기는 창에서 "이 기간 보기"를 눌러야 바뀐다(닫으면 그대로)
            onChange={(next) =>
              next === "custom" ? setSheetOpen(true) : setPeriod({ range: next })
            }
            options={[
              { value: "today", label: "오늘" },
              { value: "recent7", label: "최근 7일" },
              { value: "week", label: "이번 주" },
              { value: "month", label: "이번 달" },
              { value: "recent90", label: "최근 90일" },
              { value: "custom", label: "직접 고르기" },
            ]}
          />
          {/* 고른 기간은 늘 고르는 칸에 보이고, 누르면 달력 창(고르면 "직접 고르기"로) */}
          <PickerButton
            aria-label="기간 고르기"
            value={periodText}
            onClick={() => setSheetOpen(true)}
          />
          <DateRangeSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            start={start}
            end={end}
            max={today}
            onApply={(nextStart, nextEnd) => {
              setPeriod({ start: nextStart, end: nextEnd });
              setSheetOpen(false);
            }}
          />
          {tab === "orders" ? (
            <OrderStatisticsTab storeId={storeId} startDate={start} endDate={end} />
          ) : (
            <VisitorStatisticsTab storeId={storeId} startDate={start} endDate={end} />
          )}
        </>
      )}
    </AppScreen>
  );
};
