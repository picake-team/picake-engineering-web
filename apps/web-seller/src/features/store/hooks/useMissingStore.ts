import { useEffect, useRef, useState } from "react";
import { useMyStores } from "@/apps/web-seller/features/store/hooks/queries/useMyStores";
import { isStoreMissing } from "@/apps/web-seller/features/store/utils/demo-store.util";

/**
 * 주소의 스토어가 내 스토어 목록에 없는지. 실제 스토어를 만들면 서버가 예시 스토어를 지우는데, 뒤로 가기로 예시 스토어
 * 화면에 돌아오면 불러오지 못한 화면만 남는다 — 그때 첫 화면(Root)으로 보낸다.
 *
 * 목록은 앱을 켜 둔 동안 다시 받지 않으므로, 목록에 없으면 한 번 새로 받아 본 뒤에 정한다. 그러지 않으면 다른 기기에서
 * 만든 스토어를 알림으로 열 때 있는 스토어를 없다고 보고 첫 화면으로 보낸다. 새로 받다 실패하면(인터넷 끊김) 보내지 않는다.
 */
export function useMissingStore(storeId: string | undefined): boolean {
  const { stores, isSuccess, isFetching, hasNextPage, refetch } = useMyStores();
  const notInList = isStoreMissing({
    storeId,
    stores,
    isSuccess,
    isFetching,
    hasNextPage: !!hasNextPage,
  });
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const requestedId = useRef<string | null>(null);

  useEffect(() => {
    if (!notInList || !storeId || requestedId.current === storeId) return;
    requestedId.current = storeId;
    void refetch().then((result) => {
      if (!result.isError) setConfirmedId(storeId);
    });
  }, [notInList, storeId, refetch]);

  return notInList && confirmedId === storeId;
}
