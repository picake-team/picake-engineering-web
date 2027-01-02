/**
 * 통계 "유행" 탭(기획 I-119): 곧 많이 찾을 케이크(작년 네이버 검색) · 지금 뜨는 케이크(손님 화면과 같은 순위).
 * 기간을 고르지 않는다.
 * 네이버 약관: 이 목록 옆에 광고를 두거나 이 화면에 돈을 받으면 안 되고, 알림에도 넣지 않는다.
 */
import { GrayBand, GroupTitle, ListRow } from "@/apps/web-seller/common/ui/List";
import { LoadErrorState } from "@/apps/web-seller/common/ui/Surface";
import { cx } from "@/apps/web-seller/common/ui/cx";
import { useTrendsQuery } from "@/apps/web-seller/features/statistics/hooks/queries/useStatisticsQuery";
import type {
  TrendChange,
  TrendsResponseDto,
} from "@/apps/web-seller/features/statistics/types/statistics.dto";
import {
  trendBasisLabel,
  weekOfMonthLabel,
} from "@/apps/web-seller/features/statistics/utils/statistics-view.util";

/** 어제 순위와 비교. 색은 손님 웹의 요즘 뜨는 검색어와 같게 */
const CHANGE_MARK: Record<TrendChange, { text: string; label: string; color: string }> = {
  up: { text: "▲", label: "올랐어요", color: "text-trend-up" },
  down: { text: "▼", label: "내렸어요", color: "text-trend-down" },
  new: { text: "NEW", label: "새로 들었어요", color: "text-brand-ink" },
  same: { text: "–", label: "그대로예요", color: "text-ink-600" },
};

function Rank({ value }: { value: number }) {
  return <b className="w-5 shrink-0 text-center text-body tabular-nums text-ink-900">{value}</b>;
}

function UpcomingGroup({ items }: { items: TrendsResponseDto["upcoming"] }) {
  return (
    <>
      <GroupTitle className="-mb-3">곧 많이 찾을 케이크</GroupTitle>
      <div>
        {items.map(({ label, peakWeekStart }, index) => (
          <ListRow
            key={label}
            tall
            divider={index < items.length - 1}
            leading={<Rank value={index + 1} />}
            title={label}
            description={`${weekOfMonthLabel(peakWeekStart)}에 가장 많이 찾아요`}
          />
        ))}
        <p className="pt-2 text-caption text-ink-600">작년 네이버 검색 기준</p>
      </div>
    </>
  );
}

function RisingGroup({ basedOn, items }: TrendsResponseDto["rising"]) {
  return (
    <>
      <GroupTitle className="-mb-3">지금 뜨는 케이크</GroupTitle>
      <div>
        {items.map(({ rank, label, change }, index) => {
          const mark = CHANGE_MARK[change];
          return (
            <ListRow
              key={label}
              divider={index < items.length - 1}
              leading={<Rank value={rank} />}
              title={
                <span className="flex items-center gap-2">
                  {label}
                  <span className={cx("shrink-0 text-badge font-bold", mark.color)}>
                    <span aria-hidden="true">{mark.text}</span>
                    <span className="sr-only">{mark.label}</span>
                  </span>
                </span>
              }
            />
          );
        })}
        <p className="pt-2 text-caption text-ink-600">
          {basedOn ? `${trendBasisLabel(basedOn)} · ` : null}네이버 검색
        </p>
      </div>
    </>
  );
}

export function TrendStatisticsTab() {
  const { data, isError, refetch } = useTrendsQuery();
  if (!data && !isError) {
    return <span className="block h-40 animate-pulse rounded-card bg-ink-50" aria-busy="true" />;
  }
  const hasUpcoming = !!data?.upcoming.length;
  const hasRising = !!data?.rising.items.length;
  // 서버가 네이버에서 아직 받지 못했으면 두 목록이 모두 비어 온다
  if (!hasUpcoming && !hasRising) return <LoadErrorState big onRetry={() => void refetch()} />;
  return (
    <>
      {hasUpcoming ? <UpcomingGroup items={data.upcoming} /> : null}
      {hasUpcoming && hasRising ? <GrayBand /> : null}
      {hasRising ? <RisingGroup {...data.rising} /> : null}
    </>
  );
}
