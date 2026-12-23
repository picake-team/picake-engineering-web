import { useMutation } from "@tanstack/react-query";
import { uploadApi } from "@/apps/web-user/features/upload/apis/upload.api";
import { UploadFileResponse } from "@/apps/web-user/features/upload/types/upload.type";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";

/**
 * 파일 업로드 뮤테이션
 * @param waitForNetwork 끊겨 있으면 바로 실패하지 않고 연결될 때까지 기다린다. 여러 장을 차례로 올리는 화면(후기)에서 잠깐 끊겨도
 *   남은 장이 빠지지 않게. 올린 뒤 바로 예약·견적을 보내는 화면에서는 쓰지 않는다(기다렸다가 몰래 보내진다)
 */
export function useUploadFile({ waitForNetwork = false }: { waitForNetwork?: boolean } = {}) {
  const { showAlert } = useAlertStore();

  return useMutation<UploadFileResponse, Error, File>({
    ...(waitForNetwork ? { networkMode: "online" as const } : {}),
    mutationFn: (file: File) => uploadApi.uploadFile(file),
    onError: (error) => {
      showAlert({
        type: "error",
        title: "이미지 업로드 실패",
        message: getApiMessage.error(error),
      });
    },
  });
}
