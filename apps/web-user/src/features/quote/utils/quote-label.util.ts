import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";
import {
  formatHour,
  formatHourRange,
  formatPickupDate,
  kstHour,
  pickupWindow,
} from "@/apps/web-user/features/quote/utils/quote-time.util";

/** 요청서 내용을 한 줄씩 적는 글. 확인 화면(6단계)과 AI에게 주는 답(MCP)이 같은 말을 쓴다 */

/** "1월 10일(일) 오후 2시 ~ 5시", 시각을 고르지 않았으면 "아무 때나"(오늘이면 "오후 6시 이후") */
export function quotePickupLabel(
  d: Pick<QuoteDraft, "pickupDate" | "hourFrom" | "hourTo">,
  now: Date,
): string {
  const w = d.pickupDate ? pickupWindow(d.pickupDate, d.hourFrom, now) : null;
  const time =
    d.hourFrom !== null && d.hourTo !== null
      ? formatHourRange(d.hourFrom, d.hourTo)
      : w?.shifted
        ? `${formatHour(kstHour(w.start))} 이후`
        : "아무 때나";
  return `${d.pickupDate ? formatPickupDate(d.pickupDate) : ""} ${time}`.trim();
}

/** "연남동 3km 안", "○○케이크에만", "연남동 3km 안 · ○○케이크 외 1곳 + 근처 가게" */
export function quoteAreaLabel(
  d: Pick<QuoteDraft, "onlyDesignatedStores" | "stores" | "area" | "distance">,
): string {
  const [first, ...others] = d.stores;
  if (d.onlyDesignatedStores) return `${first?.name ?? ""}에만`;
  const range = d.distance === "SIDO" ? `· ${d.area?.sido} 전체` : `${d.distance}km 안`;
  const stores = first
    ? ` · ${first.name}${others.length ? ` 외 ${others.length}곳` : ""} + 근처 가게`
    : "";
  return `${d.area?.name ?? ""} ${range}${stores}`;
}
