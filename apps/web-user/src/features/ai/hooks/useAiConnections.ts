import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import { useAuthStore } from "@/apps/web-user/common/store/auth.store";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";
import { aiConnectionApi } from "@/apps/web-user/features/ai/apis/ai-connection.api";

const CONNECTIONS_KEY = ["ai", "connections"];

/** 내 계정에 연결한 AI와 AI에 붙여 넣을 주소 */
export function useAiConnections() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: CONNECTIONS_KEY,
    queryFn: aiConnectionApi.getConnections,
    enabled: isAuthenticated,
  });
}

export function useDisconnectAi() {
  const queryClient = useQueryClient();
  const { showAlert } = useAlertStore();
  return useMutation({
    mutationFn: aiConnectionApi.disconnect,
    onSuccess: (data) => queryClient.setQueryData(CONNECTIONS_KEY, data),
    onError: (error) =>
      showAlert({ type: "error", title: "오류", message: getApiMessage.error(error) }),
  });
}
