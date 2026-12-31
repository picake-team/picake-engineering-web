import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";
import {
  formatPickupDate,
  todayKstYmd,
} from "@/apps/web-user/features/quote/utils/quote-time.util";

/** 홈에서 "이어 쓰기"를 권하는 기간. 마지막으로 고친 지 이만큼 지나면 마음이 떠난 것으로 본다 */
const RESUME_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 손님이 고르거나 적은 것이 하나라도 있는지 */
export function hasDraftContent(d: QuoteDraft): boolean {
  return Boolean(d.pickupDate || d.area || d.photos.length || d.description.trim() || d.size);
}

/** 어떤 요청서인지 알아볼 말: "11월 15일(일) 픽업 · 성수동2가". 아직 고르지 않았으면 빈 글 */
export function draftHeadline(d: QuoteDraft): string {
  return [d.pickupDate ? `${formatPickupDate(d.pickupDate)} 픽업` : null, d.area?.name ?? null]
    .filter(Boolean)
    .join(" · ");
}

/** 홈에 "이어 쓰기"를 보일 요청서인지. 픽업 날짜가 지났거나 고친 지 오래되면 보이지 않는다 */
export function isDraftResumable(
  state: { draft: QuoteDraft; started: boolean; touchedAt: number | null },
  now: Date,
): boolean {
  const { draft, started, touchedAt } = state;
  if (!started || !touchedAt || !hasDraftContent(draft)) return false;
  if (now.getTime() - touchedAt > RESUME_DAYS * DAY_MS) return false;
  return !draft.pickupDate || draft.pickupDate >= todayKstYmd(now);
}
