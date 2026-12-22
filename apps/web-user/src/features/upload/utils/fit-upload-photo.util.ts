import { dataUrlToFile, shrinkPhoto } from "@/apps/web-user/features/quote/utils/quote-photo.util";

/** 이보다 큰 사진은 줄여서 올린다(서버 한도 10MB — 넘으면 영어 오류라 "일시적인 오류"로만 보이고 다시 눌러도 실패했다) */
export const UPLOAD_SHRINK_OVER_BYTES = 2 * 1024 * 1024;
/** 서버도 올린 뒤 긴 변 1600px로 줄이므로 같은 크기로 */
export const UPLOAD_MAX_SIDE = 1600;

const PASS_THROUGH_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

/**
 * 올리기 전에 사진을 서버가 받을 크기로 맞춘다. 작은 사진은 그대로, 큰 사진·서버가 받지 않는 형식(HEIC 등)은
 * 긴 변 1600px JPEG로 바꾼다. 움직이는 GIF는 그대로 둔다. 브라우저가 읽지 못하면 원본을 보낸다(서버가 판단).
 */
export async function fitPhotoForUpload(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  if (file.size <= UPLOAD_SHRINK_OVER_BYTES && PASS_THROUGH_TYPES.includes(file.type)) return file;
  try {
    const dataUrl = await shrinkPhoto(file, { maxSide: UPLOAD_MAX_SIDE });
    const base = file.name.replace(/\.[^./\\]+$/, "") || "photo";
    return dataUrlToFile(dataUrl, `${base}.jpg`);
  } catch {
    return file;
  }
}
