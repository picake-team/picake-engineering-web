import { useEffect } from "react";
import { useAlertStore } from "@/apps/web-admin/common/store/alert.store";
import getApiMessage from "@/apps/web-admin/common/utils/getApiMessage";
import { getAccessToken } from "@/apps/web-admin/common/utils/token.util";

/** React Query 조회 실패 시 공통 에러 알림 */
export function useQueryErrorAlert(query: { isError: boolean; error: unknown }) {
  const { addAlert } = useAlertStore();

  useEffect(() => {
    // 로그인이 끝나 로그인 화면으로 가는 중이면 그 안내 하나만 보이게
    if (query.isError && getAccessToken()) {
      addAlert({
        severity: "error",
        message: getApiMessage.error(query.error),
      });
    }
  }, [query.isError, query.error, addAlert]);
}
