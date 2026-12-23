import { useEffect } from "react";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";

/**
 * React Query 조회 실패 시 공통 에러 알림 (useStoreFeeds 패턴).
 * 뒤에서 다시 읽다 실패한 것(보던 내용이 있음)은 알리지 않는다 — 끊긴 채 뒤로 가기만 해도 보던 화면 위에 창이 떴다(12-23 검토)
 */
export function useQueryErrorAlert(query: { isError: boolean; error: unknown; data?: unknown }) {
  const { showAlert } = useAlertStore();
  const failed = query.isError && query.data === undefined;

  useEffect(() => {
    if (failed) {
      showAlert({
        type: "error",
        title: "오류",
        message: getApiMessage.error(query.error),
      });
    }
  }, [failed, query.error, showAlert]);
}
