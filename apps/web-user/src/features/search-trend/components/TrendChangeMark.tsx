import { cn } from "@/apps/web-user/common/lib/utils";
import type { SearchTrendChange } from "@/apps/web-user/features/search-trend/types/search-trend.type";

/** 어제와 비교한 표시: 오르면 빨강 ▲ · 내리면 파랑 ▼ · 새로 들면 주황 NEW · 그대로면 회색 – (모두 글자 11) */
const MARK: Record<SearchTrendChange, { text: string; label: string; className: string }> = {
  up: { text: "▲", label: "올랐어요", className: "text-red-400" },
  down: { text: "▼", label: "내렸어요", className: "text-blue-400" },
  new: { text: "NEW", label: "새로 들었어요", className: "font-bold text-primary" },
  same: { text: "–", label: "그대로예요", className: "text-gray-300" },
};

export function TrendChangeMark({
  change,
  className,
}: {
  change: SearchTrendChange;
  className?: string;
}) {
  const mark = MARK[change] ?? MARK.same;
  return (
    <span className={cn("shrink-0 text-2xs leading-none", mark.className, className)}>
      <span aria-hidden>{mark.text}</span>
      <span className="sr-only">{mark.label}</span>
    </span>
  );
}
