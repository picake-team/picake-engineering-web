import { describe, expect, it } from "vitest";
import { smallPhotoUrl } from "@/apps/web-seller/common/utils/photo-url.util";

const BASE = "https://static-production.picakes.com/uploads";

describe("목록용 작은 사진 주소", () => {
  it("작은 사진이 함께 있는 사진(_t)만 _s로 바꾼다", () => {
    expect(smallPhotoUrl(`${BASE}/1798000000000_ab12cd34_t.jpg`)).toBe(
      `${BASE}/1798000000000_ab12cd34_s.jpg`,
    );
    expect(smallPhotoUrl(`${BASE}/1798000000000_ab12cd34_t.png`)).toMatch(/_s\.png$/);
  });

  it("스마트스토어 사진은 네이버가 줄인 것을 받는다(이미 크기가 붙은 주소는 그대로)", () => {
    const photo = "https://shop-phinf.pstatic.net/20260101_1/cake.png";
    expect(smallPhotoUrl(photo)).toBe(`${photo}?type=f200`);
    expect(smallPhotoUrl(`${photo}?type=m510`)).toBe(`${photo}?type=m510`);
  });

  it("예전 사진·바깥 사진·디자인 모음 사진·빈 값은 그대로", () => {
    for (const url of [
      `${BASE}/1796259244681_b4a520d6.jpg`,
      "https://phinf.pstatic.net/some_t.jpg",
      "/images/designs/two_t.jpg",
      "",
      null,
      undefined,
    ]) {
      expect(smallPhotoUrl(url)).toBe(url);
    }
  });
});
