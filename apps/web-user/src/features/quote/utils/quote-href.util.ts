import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import type { QuoteRequestEntry } from "@/apps/web-user/features/quote/types/quote.type";

/**
 * 요청서 주소. 가게 화면·지도에서 들어오면 그 가게를 넣고, "이 가게에만"이면 only=1.
 * 읽는 쪽은 `quote-link.util`(받는 값이 거기 적혀 있다). 여러 화면의 버튼이 쓰므로 가볍게 둔다
 */
export function buildQuoteNewHref(
  entry: QuoteRequestEntry | null,
  extra: Record<string, string | number | undefined | null> = {},
): string {
  const params = new URLSearchParams(entry ? { entry } : {});
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  return `${PATHS.QUOTE.NEW}?${params}`;
}
