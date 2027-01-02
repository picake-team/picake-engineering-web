import { useMutation, useQuery } from "@tanstack/react-query";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";
import { aiConnectionApi } from "@/apps/web-user/features/ai/apis/ai-connection.api";
import type { AiConnectRequest } from "@/apps/web-user/features/ai/types/ai-connection.type";

/** 허락하기 전에: 어느 AI가 연결하려는지 */
export function useAiConnectPreview(request: AiConnectRequest | null) {
  return useQuery({
    queryKey: ["ai", "connect", request],
    queryFn: () => aiConnectionApi.preview(request!),
    enabled: request !== null,
    retry: false,
  });
}

/** 허락하고 AI 앱으로 돌아간다 */
export function useApproveAiConnect() {
  const { showAlert } = useAlertStore();
  return useMutation({
    mutationFn: aiConnectionApi.approve,
    onSuccess: ({ redirectUrl }) => window.location.assign(redirectUrl),
    onError: (error) =>
      showAlert({ type: "error", title: "연결하지 못했어요", message: getApiMessage.error(error) }),
  });
}
