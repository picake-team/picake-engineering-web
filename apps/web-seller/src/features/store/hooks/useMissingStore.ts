import { useMyStores } from "@/apps/web-seller/features/store/hooks/queries/useMyStores";
import { isStoreMissing } from "@/apps/web-seller/features/store/utils/demo-store.util";

/**
 * 주소의 스토어가 내 스토어 목록에 없는지. 실제 스토어를 만들면 서버가 예시 스토어를 지우는데, 뒤로 가기로 예시 스토어
 * 화면에 돌아오면 불러오지 못한 화면만 남는다 — 그때 첫 화면(Root)으로 보낸다.
 */
export function useMissingStore(storeId: string | undefined): boolean {
  const { stores, isSuccess, isFetching, hasNextPage } = useMyStores();
  return isStoreMissing({ storeId, stores, isSuccess, isFetching, hasNextPage: !!hasNextPage });
}
