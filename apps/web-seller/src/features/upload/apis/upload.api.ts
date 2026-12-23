import { sellerClient } from "@/apps/web-seller/common/config/axios.config";
import { fitPhotoForUpload } from "@/apps/web-seller/common/utils/photo.util";
import type { UploadFileResponseDto } from "@/apps/web-seller/features/upload/types/upload.dto";

export const uploadApi = {
  // 파일 업로드
  uploadFile: async (file: File): Promise<UploadFileResponseDto> => {
    const formData = new FormData();
    // 큰 사진은 줄여서 — 상품·로고·소식·프로필·설명 사진이 모두 이 길로 올라간다
    formData.append("file", await fitPhotoForUpload(file));

    const response = await sellerClient.post("/uploads/file", formData, {
      timeout: 120_000,
    });
    return response.data.data;
  },
};
