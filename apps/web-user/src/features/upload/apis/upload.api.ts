import { consumerClient } from "@/apps/web-user/common/config/axios.config";
import { UploadFileResponse } from "@/apps/web-user/features/upload/types/upload.type";
import { fitPhotoForUpload } from "@/apps/web-user/features/upload/utils/fit-upload-photo.util";

export const uploadApi = {
  // 파일 업로드 (단일 파일)
  uploadFile: async (file: File): Promise<UploadFileResponse> => {
    const formData = new FormData();
    // 큰 사진은 줄여서(예약 사진 옵션·후기·프로필 사진이 원본 그대로 올라가 10MB에서 막혔다)
    formData.append("file", await fitPhotoForUpload(file));

    const response = await consumerClient.post("/uploads/file", formData, {
      timeout: 120_000,
    });
    return response.data.data;
  },
};
