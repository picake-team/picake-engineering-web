/**
 * 후기에 보이는 별점("3.5", "4"). 손님이 반 개(0.5) 단위로 주므로 준 대로 보인다 —
 * 전에는 반올림해 3.5점을 준 후기가 "4", 4.5점이 "5"로 보였다(12-23 검토).
 */
export function formatRating(rating: number): string {
  return String(Math.round(rating * 10) / 10);
}
