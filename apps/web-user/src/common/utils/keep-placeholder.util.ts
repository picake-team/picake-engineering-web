interface PrefetchedQuery {
  data: unknown;
  isError: boolean;
  error: unknown;
  isPlaceholderData: boolean;
}

/** 서버가 "없다"고 답했는지(지우거나 숨긴 상품·가게). 끊김·서버 오류·요청이 많아 막힌 것(429)과 다르다 */
export function isGoneError(error: unknown): boolean {
  return (error as { response?: { status?: number } } | null)?.response?.status === 404;
}

/**
 * 서버가 미리 받아 둔 값(placeholder)으로 그린 화면은, 새로 받기가 끊기거나 서버 오류로 실패해도 그대로 둔다 —
 * TanStack Query는 실패하면 placeholder를 버려, 보이던 상품이 "불러오지 못했어요"로 바뀐다(12-23 검토).
 * 그사이 지우거나 숨긴 것(404)이면 버린다.
 */
export function keepPlaceholder<Q extends PrefetchedQuery>(
  query: Q,
  placeholder: NonNullable<Q["data"]> | undefined,
): Q {
  if (placeholder === undefined || !query.isError || query.data !== undefined) return query;
  if (isGoneError(query.error)) return query;
  return { ...query, data: placeholder, isError: false, isPlaceholderData: true };
}
