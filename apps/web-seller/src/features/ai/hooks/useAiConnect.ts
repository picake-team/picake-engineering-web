import { useMutation, useQuery } from "@tanstack/react-query";
import { useAlertStore } from "@/apps/web-seller/common/store/alert.store";
import getApiMessage from "@/apps/web-seller/common/utils/getApiMessage";
import { aiConnectionApi } from "@/apps/web-seller/features/ai/apis/ai-connection.api";
import type { AiConnectRequestDto } from "@/apps/web-seller/features/ai/types/ai-connection.dto";

/** 허락하기 전에: 어느 AI가 연결하려는지 */
export function useAiConnectPreview(request: AiConnectRequestDto | null) {
  return useQuery({
    queryKey: ["ai", "connect", request],
    queryFn: () => aiConnectionApi.preview(request!),
    enabled: request !== null,
    retry: false,
  });
}

/** 허락하고 AI 앱으로 돌아간다 */
export function useApproveAiConnect() {
  const { addAlert } = useAlertStore();
  return useMutation({
    mutationFn: aiConnectionApi.approve,
    onSuccess: ({ redirectUrl }) => window.location.assign(redirectUrl),
    onError: (error) => addAlert({ severity: "error", message: getApiMessage.error(error) }),
  });
}
