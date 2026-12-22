/**
 * 참고 사진을 긴 쪽 1280px·JPEG로 줄여 data URL로 만든다(로그인 전에 기기에 잠깐 두려고).
 * 보낼 때 다시 File로 바꿔 업로드 API로 올린다.
 */
const MAX_SIDE = 1280;
const QUALITY = 0.8;

/**
 * 둘째 값은 숫자가 아니라 `{ maxSide }`로 받는다 — `files.map(shrinkPhoto)`처럼 쓰면 순번(0·1·2)이 크기로 들어가
 * 첫 사진이 0픽셀이 되고 견적 요청이 막혔다(12-23). 이 모양이면 타입 검사가 막는다.
 */
export async function shrinkPhoto(
  file: File,
  { maxSide = MAX_SIDE }: { maxSide?: number } = {},
): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = bitmapUrl;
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
    const dataUrl = canvas.toDataURL("image/jpeg", QUALITY);
    // 캔버스가 비면(크기 0, 메모리 부족) 브라우저가 "data:,"를 준다 — 빈 파일을 올리지 않게 "열 수 없는 사진"으로 알린다
    if (!dataUrl.startsWith("data:image/")) throw new Error("empty canvas");
    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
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

/** 줄인 사진으로 보기엔 너무 짧은 data URL(몇 픽셀짜리·빈 사진) */
const MIN_PHOTO_DATA_URL_LENGTH = 2000;

/** 기기에 남은 요청서의 사진 중 직접 올린 사진이 깨졌는지(12-23 0~2픽셀 사진, 디자인·상품 사진은 주소라 해당 없음) */
export function isBrokenDraftPhoto(photo: {
  dataUrl: string;
  designId?: string;
  remoteUrl?: string;
}): boolean {
  if (photo.designId || photo.remoteUrl) return false;
  return (
    !photo.dataUrl.startsWith("data:image/") || photo.dataUrl.length < MIN_PHOTO_DATA_URL_LENGTH
  );
}
