/** 예산(1개 기준, 원). 최소만 있으면 "N만원 이상", 최대만 있으면 "N만원까지" */
export interface QuoteBudget {
  min: number | null;
  max: number | null;
}

const MAN = 10_000;
/** 예산 칸의 경계 금액(만 원). 위로 갈수록 한 칸이 넓어진다. 끝은 서버가 받는 가장 큰 예산 */
const EDGES = [
  3, 5, 7, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 250, 300, 400, 500, 700, 1000,
];
/** 경계 다섯 개면 칸이 여섯 개 */
const EDGE_COUNT = 5;

/**
 * 손님이 고를 예산 여섯 칸(운영자 2027-01-02, 전에는 늘 1만~10만원+ 막대). 첫 칸이 그 케이크 값보다 조금 위(10%)에서 끝나게
 * 시작해, 값이 얼마인 상품이든 살 수 있는 예산이 보인다 — 4만원이면 "5만원까지"부터 "20만원 이상"까지.
 * 값을 모르면(상품 없이 연 요청서) "3만원까지"부터
 */
export function budgetOptions(price: number | null): QuoteBudget[] {
  const over = price === null ? 0 : EDGES.findIndex((edge) => edge * MAN * 10 >= price * 11);
  const last = EDGES.length - EDGE_COUNT;
  const first = over < 0 ? last : Math.min(over, last);
  const edges = EDGES.slice(first, first + EDGE_COUNT).map((edge) => edge * MAN);
  return [
    { min: null, max: edges[0] },
    ...edges.slice(1).map((max, i) => ({ min: edges[i], max })),
    { min: edges[EDGE_COUNT - 1], max: null },
  ];
}

/** 말로 한 예산("6만원까지", "5만~8만원", "10만원 이상")이 드는 칸. 얼마까지인지를 먼저 본다 */
export function budgetFor(
  options: QuoteBudget[],
  { min, max }: QuoteBudget,
): QuoteBudget | undefined {
  if (min === null && max === null) return undefined;
  return options.find((o) => o.max === null || (max === null ? min! < o.max : max <= o.max));
}

const man = (won: number) => `${(won / MAN).toLocaleString("ko-KR")}만`;

/** "5만원까지" · "5만~7만원" · "20만원 이상" · "안 정했어요"(보낸 뒤 서버가 주는 글과 같다) */
export function budgetText(budget: QuoteBudget | null): string {
  const { min = null, max = null } = budget ?? {};
  if (min === null) return max === null ? "안 정했어요" : `${man(max)}원까지`;
  if (max === null) return `${man(min)}원 이상`;
  return `${man(min)}~${man(max)}원`;
}
