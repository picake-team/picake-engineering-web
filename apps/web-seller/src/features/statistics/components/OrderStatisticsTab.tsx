/**
 * 통계 "주문" 탭: 매출·주문 수, 받은 곳, 잘 팔린 상품(매출 순·주문 수 순), 많이 고른 크기·맛, 접어 둔 것(며칠 전에 예약하는지,
 * 다시 온 손님, 견적, 취소한 이유, 언제 주문·픽업이 많은지). 주문이 없어도 숨기지 않고 0으로 보인다(기획 I-119, 운영자 2027-01-02).
 * 세는 기준은 주문 접수일, 픽업 완료한 주문만(견적은 받은 요청, 취소는 취소된 주문).
 * 직접 적은 주문(기획 I-42)은 매출·주문 수에 더하고(픽업 날이 지난, 금액 적은 주문), 있으면 "Picake · 직접 적음"으로 나눠 보이고
 * "받은 곳" 막대(1등만 주황)를 둔다. 픽업 날·시각 그래프에도 더한다. 잘 팔린 상품과 그 아래 묶음은 Picake 주문만.
 */
import { useState } from "react";
import { SegmentedTabs } from "@/apps/web-seller/common/ui/Choice";
import { FoldRow, GroupTitle } from "@/apps/web-seller/common/ui/List";
import { LoadErrorState } from "@/apps/web-seller/common/ui/Surface";
import { euRo } from "@/apps/web-seller/common/utils/josa.util";
import { formatWon } from "@/apps/web-seller/common/utils/won.util";
import { MANUAL_ORDER_SOURCE_LABEL } from "@/apps/web-seller/features/manual-order/constants/manual-order.constant";
import {
  Bars,
  ColumnChart,
  PeriodNumbers,
  StatCard,
} from "@/apps/web-seller/features/statistics/components/StatisticsCharts";
import {
  useOrderInsightsQuery,
  useStatisticsOverviewQuery,
} from "@/apps/web-seller/features/statistics/hooks/queries/useStatisticsQuery";
import type {
  OrderInsightsResponseDto,
  OrderStatisticsHourlyDto,
  OrderStatisticsOverviewResponseDto,
  OrderStatisticsWeekdayDto,
  StatisticsPeriodParams,
} from "@/apps/web-seller/features/statistics/types/statistics.dto";
import {
  cancelBars,
  cancelText,
  formatCount,
  hourlyColumns,
  leadDayColumns,
  leadDayText,
  weekdayColumns,
} from "@/apps/web-seller/features/statistics/utils/statistics-view.util";

const orders = (count: number) => formatCount(count, "건");
const people = (count: number) => formatCount(count, "명");

/** 같은 요일·시간 칸끼리 더한다(Picake + 직접 적은 주문) */
function sumWeekday(a: OrderStatisticsWeekdayDto[], b: OrderStatisticsWeekdayDto[] | undefined) {
  if (!b) return a;
  return a.map((r) => ({
    ...r,
    total: r.total + (b.find((x) => x.weekday === r.weekday)?.total ?? 0),
  }));
}
function sumHourly(a: OrderStatisticsHourlyDto[], b: OrderStatisticsHourlyDto[] | undefined) {
  if (!b) return a;
  const out = new Map<number, number>();
  for (const r of [...a, ...b]) out.set(r.hour, (out.get(r.hour) ?? 0) + r.count);
  return Array.from(out, ([hour, count]) => ({ hour, count }));
}

/** 받은 곳: Picake + 직접 적은 주문의 받은 곳 */
function SourceGroup({ data }: { data: OrderStatisticsOverviewResponseDto }) {
  const { manual } = data;
  if (!manual || manual.totalOrders === 0) return null;
  const rows = [
    { key: "PICAKE", label: "Picake", sales: data.totalSales, orders: data.totalOrders },
    ...manual.bySource.map((r) => ({
      key: r.source,
      label: MANUAL_ORDER_SOURCE_LABEL[r.source],
      sales: r.sales,
      orders: r.orders,
    })),
  ]
    .filter((r) => r.orders > 0)
    // "가장 많이 받았어요"·"카톡 2건"과 맞게 건수 순(같으면 매출 순)
    .sort((a, b) => b.orders - a.orders || b.sales - a.sales);
  return (
    <>
      <GroupTitle>받은 곳</GroupTitle>
      <p className="-mt-3 text-caption text-ink-600">
        {/* "Picake"는 한글이 아니라 조사를 정해 둔다("피케이크로") */}
        {rows[0].label}
        {rows[0].label === "Picake" ? "로" : euRo(rows[0].label)} 가장 많이 받았어요
      </p>
      <Bars
        rows={rows.map((r) => ({ key: r.key, label: `${r.label} ${r.orders}건`, value: r.sales }))}
        format={formatWon}
        topKey={rows[0].key}
      />
    </>
  );
}

function ProductGroup({ data }: { data: OrderStatisticsOverviewResponseDto }) {
  const [rankBy, setRankBy] = useState<"revenue" | "orders">("revenue");
  const products = rankBy === "revenue" ? data.topProductsByRevenue : data.topProductsByOrders;
  if (products.length === 0) return null;
  return (
    <>
      <GroupTitle
        action={
          data.manual && data.manual.totalOrders > 0 ? (
            <span className="text-sub text-ink-600">Picake 주문</span>
          ) : undefined
        }
      >
        잘 팔린 상품
      </GroupTitle>
      <SegmentedTabs
        label="상품 순위 기준"
        value={rankBy}
        onChange={setRankBy}
        options={[
          { value: "revenue", label: "매출 순" },
          { value: "orders", label: "주문 수 순" },
        ]}
      />
      <Bars
        rows={products.map((p) => ({
          key: p.productId,
          label: p.productName,
          value: rankBy === "revenue" ? p.revenue : p.orderCount,
        }))}
        format={rankBy === "revenue" ? formatWon : orders}
      />
    </>
  );
}

function PickGroup({ sizes, options }: Pick<OrderInsightsResponseDto, "sizes" | "options">) {
  const [by, setBy] = useState<"size" | "option">("size");
  const tabs = [
    { value: "size" as const, label: "크기", rows: sizes },
    { value: "option" as const, label: "맛·옵션", rows: options },
  ].filter((tab) => tab.rows.length > 0);
  const tab = tabs.find(({ value }) => value === by) ?? tabs[0];
  if (!tab) return null;
  return (
    <>
      <GroupTitle>많이 고른 크기·맛</GroupTitle>
      <SegmentedTabs label="고른 것" value={tab.value} onChange={setBy} options={tabs} />
      <Bars
        rows={tab.rows.map((row) => ({ key: row.label, label: row.label, value: row.orders }))}
        format={orders}
      />
    </>
  );
}

function InsightFolds({ leadDays, returning, quotes, cancels }: OrderInsightsResponseDto) {
  const { customers, returningCustomers } = returning;
  return (
    <>
      <FoldRow title="며칠 전에 예약하는지" description={leadDayText(leadDays)}>
        <ColumnChart
          title="픽업 며칠 전에 예약했는지"
          columns={leadDayColumns(leadDays)}
          hideTitle
        />
      </FoldRow>
      <FoldRow
        title="다시 온 손님"
        description={
          returningCustomers > 0
            ? `손님 ${people(customers)} 중 ${people(returningCustomers)}이 다시 주문했어요`
            : `손님 ${people(customers)}`
        }
      >
        <Bars
          rows={[
            { key: "all", label: "주문한 손님", value: customers },
            { key: "returning", label: "다시 주문한 손님", value: returningCustomers },
          ]}
          format={people}
        />
      </FoldRow>
      <FoldRow
        title="견적"
        description={`받은 요청 ${orders(quotes.received)} · 보낸 견적 ${orders(quotes.sent)} · 예약 ${orders(quotes.reserved)}`}
      >
        <Bars
          rows={[
            { key: "received", label: "받은 요청", value: quotes.received },
            { key: "sent", label: "보낸 견적", value: quotes.sent },
            { key: "reserved", label: "예약", value: quotes.reserved },
          ]}
          format={orders}
        />
      </FoldRow>
      <FoldRow title="취소한 이유" description={cancelText(cancels)}>
        <Bars rows={cancelBars(cancels)} format={orders} />
      </FoldRow>
    </>
  );
}

function WhenFold({ data }: { data: OrderStatisticsOverviewResponseDto }) {
  const { manual } = data;
  return (
    <FoldRow title="언제 주문·픽업이 많은지" description="요일별·시간대별 주문과 픽업">
      <ColumnChart title="요일별 주문 (주문받은 날)" columns={weekdayColumns(data.weekdayOrders)} />
      <ColumnChart
        title="시간대별 주문 (주문받은 시각)"
        columns={hourlyColumns(data.hourlyOrders)}
      />
      <ColumnChart
        title="요일별 픽업 (픽업 날)"
        columns={weekdayColumns(sumWeekday(data.weekdayPickupOrders, manual?.weekdayPickupOrders))}
      />
      <ColumnChart
        title="시간대별 픽업 (픽업 시각)"
        columns={hourlyColumns(sumHourly(data.hourlyPickupOrders, manual?.hourlyPickupOrders))}
      />
    </FoldRow>
  );
}

const Skeleton = () => (
  <span className="block h-40 animate-pulse rounded-card bg-ink-50" aria-busy="true" />
);

export function OrderStatisticsTab(period: StatisticsPeriodParams) {
  const q = useStatisticsOverviewQuery(period);
  const insights = useOrderInsightsQuery(period);
  const data = q.data;
  const manual = data?.manual;

  const caption = (
    <p className="text-caption leading-normal text-ink-600">
      픽업 완료한 주문만, 주문받은 날 기준으로 세어요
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
    <PeriodNumbers loading={q.isPlaceholderData || insights.isPlaceholderData}>
      {caption}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="매출"
          value={data ? formatWon(data.totalSales + (manual?.totalSales ?? 0)) : "–"}
        />
        <StatCard
          label="주문 수"
          value={data ? orders(data.totalOrders + (manual?.totalOrders ?? 0)) : "–"}
        />
      </div>
      {data && manual && manual.totalOrders > 0 ? (
        <div className="-mt-1 flex flex-col gap-0.5">
          <p className="text-sub tabular-nums text-ink-600">
            Picake {formatWon(data.totalSales)} · 직접 적음 {formatWon(manual.totalSales)}
          </p>
          <p className="text-caption text-ink-600">직접 적은 주문은 픽업 날 기준으로 세어요</p>
        </div>
      ) : null}
      {data ? (
        <>
          <SourceGroup data={data} />
          <ProductGroup data={data} />
          {insights.data ? (
            <PickGroup sizes={insights.data.sizes} options={insights.data.options} />
          ) : insights.isError ? (
            <LoadErrorState onRetry={() => void insights.refetch()} />
          ) : (
            <Skeleton />
          )}
          <div className="flex flex-col">
            {insights.data ? <InsightFolds {...insights.data} /> : null}
            <WhenFold data={data} />
          </div>
        </>
      ) : (
        <Skeleton />
      )}
    </PeriodNumbers>
  );
}
