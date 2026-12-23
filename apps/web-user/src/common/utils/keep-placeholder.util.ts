import type { UseQueryResult } from "@tanstack/react-query";

/**
 * 서버가 미리 받아 둔 값(placeholder)으로 그린 화면은, 새로 받기가 끊기거나 서버 오류로 실패해도 그대로 둔다 —
 * TanStack Query는 실패하면 placeholder를 버려, 보이던 상품이 "불러오지 못했어요"로 바뀐다(12-23 검토).
 * 서버가 4xx로 답한 것은 지우거나 숨긴 상품이므로 버린다.
 */
export function keepPlaceholder<T>(
  query: UseQueryResult<T>,
  placeholder: T | undefined,
): UseQueryResult<T> {
  if (placeholder === undefined || !query.isError || query.data !== undefined) return query;
  const status = (query.error as { response?: { status?: number } } | null)?.response?.status ?? 0;
  if (status >= 400 && status < 500) return query;
  return {
    ...query,
    data: placeholder,
    isError: false,
    isPlaceholderData: true,
  } as unknown as UseQueryResult<T>;
}
