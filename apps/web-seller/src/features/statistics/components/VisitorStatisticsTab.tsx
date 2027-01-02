/**
 * 통계 "손님" 탭(기획 I-119): 방문한 손님·상품 조회·새 좋아요·예약 신청, 날짜별 방문, 예약까지, 많이 본 상품,
 * 어디서 왔는지, 언제 많이 보는지, 문의한 손님. 0이어도 모두 보인다(운영자 2027-01-02).
 */
import { useState } from "react";
import { Button } from "@/apps/web-seller/common/ui/Button";
import { SegmentedTabs } from "@/apps/web-seller/common/ui/Choice";
import { FoldRow, GroupTitle } from "@/apps/web-seller/common/ui/List";
import { LoadErrorState } from "@/apps/web-seller/common/ui/Surface";
import { Icon } from "@/apps/web-seller/common/ui/icons";
import { useKstTodayKey } from "@/apps/web-seller/common/hooks/useKstTodayKey";
import { formatKstMonthDay, formatRemainingHm } from "@/apps/web-seller/common/utils/kst-date.util";
import { ShareLinkSheet } from "@/apps/web-seller/features/store/components/mobile/ShareLinkSheet";
import { useStoreDetail } from "@/apps/web-seller/features/store/hooks/queries/useStoreQuery";
import {
  Bars,
  ColumnChart,
  PeriodNumbers,
  StatCard,
} from "@/apps/web-seller/features/statistics/components/StatisticsCharts";
import { useVisitorOverviewQuery } from "@/apps/web-seller/features/statistics/hooks/queries/useStatisticsQuery";
import type {
  StatisticsPeriodParams,
  VisitorOverviewResponseDto,
} from "@/apps/web-seller/features/statistics/types/statistics.dto";
import {
  formatCount,
  hourlyColumns,
  previousPeriodLabel,
  soleTopIndex,
  sourceBars,
  topSourceText,
  visitorColumns,
  weekdayColumns,
} from "@/apps/web-seller/features/statistics/utils/statistics-view.util";

const TOTALS = [
  { key: "visitors", label: "방문한 손님", unit: "명" },
  { key: "productViews", label: "상품 조회", unit: "회" },
  { key: "newLikes", label: "새 좋아요", unit: "개" },
  { key: "reservations", label: "예약 신청", unit: "건" },
] as const;

const people = (count: number) => formatCount(count, "명");

/** 온 손님이 없을 때 링크부터 보내게. 예시 스토어는 손님이 주문할 수 없어 권하지 않는다 */
function SendLinkCard({ storeId }: { storeId: string }) {
  const { data: store } = useStoreDetail(storeId);
  const [open, setOpen] = useState(false);
  if (!store || store.isDemo) return null;
  return (
    <div className="flex items-center gap-3 rounded-card border border-ink-100 px-4 py-3">
      <span className="shrink-0 text-brand">
        <Icon name="share" size={22} strokeWidth={2} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-body font-semibold text-ink-900">아직 방문한 손님이 없어요</span>
        <span className="text-caption text-ink-600">스토어 링크를 보내 보세요</span>
      </span>
      <Button size="md" onClick={() => setOpen(true)}>
        링크 보내기
      </Button>
      <ShareLinkSheet
        open={open}
        onClose={() => setOpen(false)}
        storeId={storeId}
        storeName={store.name}
      />
    </div>
  );
}

function FunnelGroup({ funnel }: { funnel: VisitorOverviewResponseDto["funnel"] }) {
  return (
    <>
      <GroupTitle>예약까지</GroupTitle>
      {funnel.senders > 0 ? (
        <p className="-mt-3 text-caption text-ink-600">
          방문한 손님 {people(funnel.visitors)} 중 {people(funnel.senders)}이 예약이나 견적을
          보냈어요
        </p>
      ) : null}
      <Bars
        rows={[
          { key: "visitors", label: "방문한 손님", value: funnel.visitors },
          { key: "viewers", label: "상품을 본 손님", value: funnel.productViewers },
          { key: "starters", label: "예약·견적을 시작한 손님", value: funnel.starters },
          { key: "senders", label: "예약·견적을 보낸 손님", value: funnel.senders },
        ]}
        format={people}
      />
    </>
  );
}

function ProductGroup({ data }: { data: VisitorOverviewResponseDto }) {
  const [by, setBy] = useState<"views" | "likes">("views");
  const products = by === "views" ? data.topProductsByViews : data.topProductsByLikes;
  if (products.length === 0) return null;
  return (
    <>
      <GroupTitle>많이 본 상품</GroupTitle>
      <SegmentedTabs
        label="상품 순위 기준"
        value={by}
        onChange={setBy}
        options={[
          { value: "views", label: "조회 순" },
          { value: "likes", label: "좋아요 순" },
        ]}
      />
      <Bars
        rows={products.map((p) => ({
          key: p.productId,
          label: p.productName,
          value: by === "views" ? p.views : p.newLikes,
        }))}
        format={(value) => formatCount(value, by === "views" ? "회" : "개")}
      />
    </>
  );
}

function SourceGroup({ sources }: { sources: VisitorOverviewResponseDto["sources"] }) {
  const topText = topSourceText(sources);
  return (
    <>
      <GroupTitle>어디서 왔는지</GroupTitle>
      {topText ? <p className="-mt-3 text-caption text-ink-600">{topText}</p> : null}
      <Bars rows={sourceBars(sources)} format={people} />
    </>
  );
}

function WhenFold({ data }: { data: VisitorOverviewResponseDto }) {
  const hours = hourlyColumns(data.hourlyVisitors);
  const topHour = hours[soleTopIndex(hours.map((hour) => hour.value))];
  // 이레까지는 위 날짜별 막대가 이미 요일별이다
  const overAWeek = data.chart.unit === "WEEK" || data.chart.points.length > 7;
  return (
    <FoldRow
      title="언제 많이 보는지"
      description={
        topHour
          ? `${topHour.name}에 가장 많이 봐요`
          : `${overAWeek ? "요일별·시간대별" : "시간대별"} 방문`
      }
    >
      {overAWeek ? (
        <ColumnChart title="요일별 방문한 손님" columns={weekdayColumns(data.weekdayVisitors)} />
      ) : null}
      <ColumnChart title="시간대별 방문한 손님" columns={hours} />
    </FoldRow>
  );
}

function InquiryFold({ inquiries }: { inquiries: VisitorOverviewResponseDto["inquiries"] }) {
  const { chat, kakao, phone, instagram, chatReplyMinutes } = inquiries;
  const rows = [
    { key: "chat", short: "채팅", label: "Picake 채팅", value: chat },
    { key: "kakao", short: "카카오톡", label: "카카오톡 채널", value: kakao },
    { key: "phone", short: "전화", label: "전화", value: phone },
    { key: "instagram", short: "인스타그램", label: "인스타그램", value: instagram },
  ];
  return (
    <FoldRow
      title="문의한 손님"
      description={rows.map((row) => `${row.short} ${people(row.value)}`).join(" · ")}
    >
      <Bars rows={[...rows].sort((a, b) => b.value - a.value)} format={people} />
      {chatReplyMinutes !== null ? (
        <p className="-mt-2 text-sub text-ink-600">
          채팅 답장까지 보통 {formatRemainingHm(chatReplyMinutes * 60_000)} 걸렸어요
        </p>
      ) : null}
    </FoldRow>
  );
}

export function VisitorStatisticsTab(period: StatisticsPeriodParams) {
  const q = useVisitorOverviewQuery(period);
  const data = q.data;
  const today = useKstTodayKey();

  const caption = (
    <p className="text-caption leading-normal text-ink-600">
      같은 손님은 한 번만 세고, 사장님이 로그인하고 본 것은 빼요
      {data && data.startDate < data.countedFrom ? (
        <>
          <br />
          방문과 상품 조회는 {formatKstMonthDay(data.countedFrom)}부터 셌어요
        </>
      ) : null}
    </p>
  );
  if (q.isError && !data) {
    return (
      <>
        {caption}
        <LoadErrorState big onRetry={() => void q.refetch()} />
      </>
    );
  }
  return (
    <PeriodNumbers loading={q.isPlaceholderData}>
      {caption}
      <div className="grid grid-cols-2 gap-3">
        {TOTALS.map(({ key, label, unit }) => {
          const before = data?.previous[key];
          return (
            <StatCard
              key={key}
              label={label}
              value={data ? formatCount(data.totals[key], unit) : "–"}
              sub={
                data && typeof before === "number"
                  ? `${previousPeriodLabel(data.startDate, data.endDate)} ${formatCount(before, unit)}`
                  : null
              }
            />
          );
        })}
      </div>
      {data ? (
        <>
          {/* 지난 기간은 지금 링크를 보내도 바뀌지 않으니 오늘이 들어간 기간에만 */}
          {data.totals.visitors === 0 && data.endDate === today ? (
            <SendLinkCard storeId={period.storeId} />
          ) : null}
          {data.chart.points.length > 1 ? (
            <ColumnChart
              title={data.chart.unit === "WEEK" ? "주별 방문한 손님" : "날짜별 방문한 손님"}
              columns={visitorColumns(data.chart)}
            />
          ) : null}
          <FunnelGroup funnel={data.funnel} />
          <ProductGroup data={data} />
          <SourceGroup sources={data.sources} />
          <div className="flex flex-col">
            <WhenFold data={data} />
            <InquiryFold inquiries={data.inquiries} />
          </div>
        </>
      ) : (
        <span className="block h-40 animate-pulse rounded-card bg-ink-50" aria-busy="true" />
      )}
    </PeriodNumbers>
  );
}
