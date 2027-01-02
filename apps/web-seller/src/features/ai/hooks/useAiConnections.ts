import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAlertStore } from "@/apps/web-seller/common/store/alert.store";
import getApiMessage from "@/apps/web-seller/common/utils/getApiMessage";
import { aiConnectionApi } from "@/apps/web-seller/features/ai/apis/ai-connection.api";

const CONNECTIONS_KEY = ["ai", "connections"];

/** 내 계정에 연결한 AI와 AI에 붙여 넣을 주소 */
export function useAiConnections() {
  return useQuery({ queryKey: CONNECTIONS_KEY, queryFn: aiConnectionApi.getConnections });
}

export function useDisconnectAi() {
  const queryClient = useQueryClient();
  const { addAlert } = useAlertStore();
  return useMutation({
    mutationFn: aiConnectionApi.disconnect,
    onSuccess: (data) => queryClient.setQueryData(CONNECTIONS_KEY, data),
    onError: (error) => addAlert({ severity: "error", message: getApiMessage.error(error) }),
  });
}
