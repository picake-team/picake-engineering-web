/**
 * 목록·작은 칸에 쓰는 작은 사진 주소(짧은 변 600). 서버가 작은 사진을 함께 올린 사진은 이름 끝이 `_t`이고, 작은 사진은 같은 이름의
 * `_s`다(backend upload-url.util `smallPhotoKey`, 2026-12-24~). 그 전에 올린 사진·디자인 모음 사진은 그대로 돌려준다.
 * 크게 보는 자리(상품 첫 화면·사진 크게 보기)와 저장하는 값에는 쓰지 않는다 — 서버는 작은 사진 주소를 받지 않는다
 */
export function smallPhotoUrl<T extends string | null | undefined>(url: T): T {
  if (!url) return url;
  return url.replace(/(\/uploads\/\d+_[0-9a-f]+)_t(\.(?:jpg|png|webp))$/, "$1_s$2") as T;
}
