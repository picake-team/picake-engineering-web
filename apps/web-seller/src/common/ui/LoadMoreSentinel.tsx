import React from "react";
import { observeLoadMore } from "@/apps/web-seller/common/utils/observe-load-more.util";

/** 목록 끝에 닿으면 다음 쪽을 부른다(주문·상품·채팅·알림 목록, 휴대폰·PC 공용). 200px 앞에서 미리 부른다 */
export function LoadMoreSentinel({
  hasNext,
  loading,
  failed,
  onLoad,
}: {
  hasNext: boolean;
  loading: boolean;
  /** 방금 다음 쪽 받기가 실패했는지(`isFetchNextPageError`) — 쉬지 않고 되풀이하지 않게 */
  failed: boolean;
  onLoad: () => void;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const loadRef = React.useRef(onLoad);
  loadRef.current = onLoad;
  React.useEffect(() => {
    const el = ref.current;
    if (!el || !hasNext || loading) return;
    return observeLoadMore(el, () => loadRef.current(), { failed, rootMargin: "200px 0px" });
  }, [hasNext, loading, failed]);
  if (!hasNext) return null;
  return (
    <div ref={ref} className="flex justify-center py-3" aria-busy={loading}>
      {loading ? (
        <span className="inline-block size-5 animate-spin rounded-full border-2 border-ink-100 border-t-brand" />
      ) : null}
    </div>
  );
}
