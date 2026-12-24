import type { RecentProduct } from "@/apps/web-user/features/recent/apis/recent.api";
import { toKstWall } from "@/apps/web-user/common/utils/kst-wall.util";

/** "2026.12.23" — 한국 날짜 */
export function formatRecentDateLabel(dateStr: string): string {
  const date = toKstWall(dateStr);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

/**
 * 최근 본 상품을 본 날짜로 묶는다(서버가 본 시각 최신순으로 준 순서를 지킴).
 * 전에는 상품의 updatedAt(사장님이 상품을 고친 날)으로 묶어 오늘 본 상품이 지난 날짜 아래 나오고 날짜 순서도 섞였다(12-23).
 * 본 시각(viewedAt)이 없는 예전 서버 응답이면 updatedAt으로 묶는다.
 */
export function groupRecentProductsByViewedDate(
  products: RecentProduct[],
): { date: string; items: RecentProduct[] }[] {
  const map = new Map<string, RecentProduct[]>();
  for (const product of products) {
    const key = formatRecentDateLabel(String(product.viewedAt ?? product.updatedAt));
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(product);
  }
  return Array.from(map.entries()).map(([date, items]) => ({ date, items }));
}
