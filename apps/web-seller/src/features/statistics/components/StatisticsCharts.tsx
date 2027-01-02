/**
 * 통계 화면 부품: 숫자 칸, 가로 막대(Bars), 세로 막대(ColumnChart).
 * 주황은 가장 많은 것에만(같이 가장 많으면 함께), 나머지는 회색(주황은 뜻이 있는 곳에만).
 */
import type { ReactNode } from "react";
import { cx } from "@/apps/web-seller/common/ui/cx";
import { iGa } from "@/apps/web-seller/common/utils/josa.util";
import {
  soleTopIndex,
  type BarRow,
  type ChartColumn,
} from "@/apps/web-seller/features/statistics/utils/statistics-view.util";

export function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string | null;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-card border border-ink-100 p-4">
      <span className="text-sub text-ink-600">{label}</span>
      <span className="text-title font-bold tabular-nums text-ink-900">{value}</span>
      {sub ? <span className="text-caption tabular-nums text-ink-600">{sub}</span> : null}
    </div>
  );
}

/** 기간을 바꿔 불러오는 동안은 앞 기간의 숫자를 흐리게 둔다 */
export function PeriodNumbers({ loading, children }: { loading: boolean; children: ReactNode }) {
  return (
    <div className={cx("flex flex-col gap-3", loading && "opacity-50")} aria-busy={loading}>
      {children}
    </div>
  );
}

/** 많은 순으로 넘긴다 */
export function Bars({
  rows,
  format,
  topKey,
}: {
  rows: BarRow[];
  format: (value: number) => string;
  /** 막대 길이가 아닌 것으로 순서를 매겼을 때의 1등 */
  topKey?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const isTop = (row: BarRow) => (topKey ? row.key === topKey : row.value === max);
  return (
    <div className="flex flex-col gap-3">
      {rows.map((r) => (
        <div key={r.key} className="flex flex-col gap-2">
          <span className="flex justify-between gap-3 text-body text-ink-900">
            <span className="min-w-0 truncate">{r.label}</span>
            <b className="shrink-0 tabular-nums">{format(r.value)}</b>
          </span>
          <span className="block h-2 overflow-hidden rounded-check bg-ink-50" aria-hidden="true">
            <span
              className={cx("block h-full", isTop(r) ? "bg-brand" : "bg-ink-200")}
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </span>
        </div>
      ))}
    </div>
  );
}

/** 막대가 이보다 많으면 아래 글자는 처음·가운데·끝만 */
const EVERY_TICK_MAX = 8;
/** 막대가 몇 개 없어도(이번 주 화요일) 굵어지지 않게 적어도 일곱 칸으로 나눠 왼쪽부터 채운다 */
const MIN_SLOTS = 7;

export function ColumnChart({
  title,
  columns,
  hideTitle = false,
}: {
  title: string;
  columns: ChartColumn[];
  /** 접는 줄 이름이 같은 말을 이미 할 때(화면 읽기 프로그램에는 그대로) */
  hideTitle?: boolean;
}) {
  const values = columns.map((column) => column.value);
  const max = Math.max(1, ...values);
  const top = soleTopIndex(values);
  const grid = {
    gridTemplateColumns: `repeat(${Math.max(columns.length, MIN_SLOTS)}, minmax(0, 1fr))`,
  };
  return (
    <figure className="flex flex-col gap-2">
      {hideTitle ? null : (
        <figcaption className="flex items-baseline justify-between gap-2">
          <span className="text-sub font-bold text-ink-700">{title}</span>
          {/* 가장 많은 때를 글로도(막대만 보고 고르지 않아도 되게) */}
          {top >= 0 ? (
            <span className="text-right text-caption text-ink-600">
              {columns[top].name}
              {iGa(columns[top].name)} 가장 많아요
            </span>
          ) : null}
        </figcaption>
      )}
      <div
        className="grid h-24 items-end gap-0.5"
        style={grid}
        role="img"
        aria-label={`${title}: ${columns.map(({ name, value }) => `${name} ${value}`).join(", ")}`}
      >
        {columns.map(({ name, value }) => (
          <span
            key={name}
            className={cx(
              "block rounded-t-[3px]",
              value === 0 ? "bg-ink-100" : value === max ? "bg-brand" : "bg-ink-200",
            )}
            style={{ height: `${Math.max(4, (value / max) * 100)}%` }}
          />
        ))}
      </div>
      {columns.length <= EVERY_TICK_MAX ? (
        <div
          className="grid gap-0.5 text-center text-tab text-ink-600"
          style={grid}
          aria-hidden="true"
        >
          {columns.map(({ name, tick }) => (
            <span key={name}>{tick}</span>
          ))}
        </div>
      ) : (
        <div className="flex justify-between text-tab text-ink-600" aria-hidden="true">
          {[0, Math.floor(columns.length / 2), columns.length - 1].map((i) => (
            <span key={i}>{columns[i].tick}</span>
          ))}
        </div>
      )}
    </figure>
  );
}
