/** 이보다 큰 사진은 줄여서 올린다(휴대폰 원본 5~15MB는 오래 걸리고, 10MB가 넘으면 서버가 받지 않는다) */
export const UPLOAD_SHRINK_OVER_BYTES = 2 * 1024 * 1024;
/** 서버 한도(backend UPLOAD_CONSTANTS.MAX_FILE_SIZE) */
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

/** 사진을 긴 쪽 1600px·JPEG로 줄인다(올리는 시간·저장 비용) */
export async function shrinkPhoto(file: File, maxSide = 1600, quality = 0.82): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    // 투명한 PNG가 JPEG에서 검게 나오지 않게 흰 바탕부터
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    // 캔버스가 비면(크기 0, 메모리 부족) 브라우저가 "data:,"를 준다 — 빈 파일을 올리지 않게
    if (!dataUrl.startsWith("data:image/")) throw new Error("empty canvas");
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function dataUrlToFile(dataUrl: string, name: string): File {
  const [head, body] = dataUrl.split(",");
  const mime = head.match(/data:(.*?);/)?.[1] ?? "image/jpeg";
  const bytes = atob(body);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) arr[i] = bytes.charCodeAt(i);
  return new File([arr], name, { type: mime });
}

/**
 * 올리기 전에 서버가 받을 크기로 맞춘다(손님 웹 fitPhotoForUpload와 같은 뜻). 작은 사진은 그대로, 큰 사진과 서버가 받지 않는
 * 형식(HEIC 등)은 긴 변 1600px JPEG로. 투명할 수 있는 PNG(로고)·형식을 모르는 파일은 한도 안이면 그대로. 움직이는 GIF도 그대로. 브라우저가 읽지 못하면 원본을 보낸다(서버가 판단)
 */
export async function fitPhotoForUpload(
  file: File,
  shrink: typeof shrinkPhoto = shrinkPhoto,
): Promise<File> {
  if (file.type === "image/gif") return file;
  // 투명할 수 있거나 형식을 모르는 파일은 한도 안이면 원본 그대로(서버가 내용으로 보고 투명한 채로 줄인다)
  const keepAsIs = ["image/png", "", "application/octet-stream"].includes(file.type);
  if (keepAsIs && file.size <= UPLOAD_MAX_BYTES) return file;
  const serverReads = ["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type);
  if (serverReads && file.size <= UPLOAD_SHRINK_OVER_BYTES) return file;
  try {
    // 상품 사진은 가게의 얼굴이라 채팅 사진보다 덜 줄인다(서버가 한 번 더 줄인다)
    const dataUrl = await shrink(file, 1600, 0.9);
    const base = file.name.replace(/\.[^./\\]+$/, "") || "photo";
    return dataUrlToFile(dataUrl, `${base}.jpg`);
  } catch {
    return file;
  }
}
