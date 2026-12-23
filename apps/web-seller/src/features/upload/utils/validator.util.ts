/**
 * 파일 크기 유효성 검증 및 에러 메시지 반환
 */
export const validateFileSize = (file: File, maxSize: number): string | null => {
  if (!file) {
    return null;
  }

  if (file.size > maxSize) {
    const maxSizeMB = maxSize / (1024 * 1024);
    return `파일 용량은 ${maxSizeMB}MB 이하로 업로드해 주세요.`;
  }

  return null;
};

/**
 * 최대 이미지 개수 유효성 검증 및 에러 메시지 반환
 */
export const validateMaxImages = (currentImageCount: number, maxImages: number): string | null => {
  if (currentImageCount >= maxImages) {
    return `사진은 ${maxImages}장까지 올릴 수 있어요.`;
  }

  return null;
};

/** 서버(UPLOAD_ERROR_MESSAGES.NOT_ALLOWED_PHOTO)와 같은 글 */
const NOT_ALLOWED_PHOTO = "이 파일은 올릴 수 없어요. JPG·PNG 사진으로 골라 주세요.";

/**
 * 사진이 아닌 것이 분명한 파일만 먼저 막는다. 진짜 사진인지는 서버가 내용으로 본다 — 확장자 없는 이름을 주는
 * 안드로이드 앱이 있어, 이름으로 막으면 멀쩡한 사진을 못 올렸다(12-23 검토)
 */
export const validateFileType = (file: File): string | null => {
  // 빈 값·octet-stream은 형식을 모른다는 뜻
  const known = file.type && file.type !== "application/octet-stream";
  if (known && !file.type.startsWith("image/")) return NOT_ALLOWED_PHOTO;
  // 움직이는 사진은 상품·로고 칸에서 받지 않는다
  if (file.type === "image/gif") return NOT_ALLOWED_PHOTO;
  return null;
};
