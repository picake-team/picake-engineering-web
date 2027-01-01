/**
 * 스마트스토어 사진. 주소 끝에 크기를 붙이면 네이버가 가운데를 자른 200px 사진을 준다.
 * 원본은 한 장에 1MB가 넘기도 해, 가져오기 목록이 상품 15개에 19MB를 받았다(2027-01-02)
 */
const SMARTSTORE_PHOTO = /^https:\/\/shop-phinf\.pstatic\.net\/[^?]+$/;

/**
 * 목록·작은 칸에 쓰는 작은 사진 주소(짧은 변 600). 서버가 작은 사진을 함께 올린 사진은 이름 끝이 `_t`이고, 작은 사진은 같은 이름의
 * `_s`다(backend upload-url.util `smallPhotoKey`, 2026-12-24~). 그 전에 올린 사진·디자인 모음 사진은 그대로 돌려준다.
 * 스마트스토어 사진은 네이버가 줄인 200px 사진으로 바꾼다.
 * 사진 크게 보기·주문서 인쇄와 저장하는 값에는 쓰지 않는다 — 서버는 작은 사진 주소를 받지 않는다
 */
export function smallPhotoUrl<T extends string | null | undefined>(url: T): T {
  if (!url) return url;
  if (SMARTSTORE_PHOTO.test(url)) return `${url}?type=f200` as T;
  return url.replace(/(\/uploads\/\d+_[0-9a-f]+)_t(\.(?:jpg|png|webp))$/, "$1_s$2") as T;
}
