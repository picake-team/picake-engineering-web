import { describe, expect, it } from "vitest";
import {
  buildNotFoundMetadata,
  toMetaDescription,
} from "@/apps/web-user/common/utils/metadata.util";

describe("buildNotFoundMetadata", () => {
  it("없는 상품·가게 주소는 검색에 남지 않게 막는다", () => {
    const meta = buildNotFoundMetadata("상품을 찾을 수 없어요");
    expect(meta.title).toBe("상품을 찾을 수 없어요");
    expect(meta.robots).toEqual({ index: false, follow: false });
  });
});

describe("toMetaDescription", () => {
  it("꾸밈 글자·이모지·태그를 빼고 한 줄로", () => {
    expect(
      toMetaDescription("<p>୨୧ 마음샘플케이크 ୨୧</p>\n🎂 주문 제작 케이크를 만듭니다 ✿", "기본"),
    ).toBe("마음샘플케이크 주문 제작 케이크를 만듭니다");
  });

  it("값·시간에 쓰는 기호는 남긴다", () => {
    expect(toMetaDescription("1호 30,000원~ (10:00~18:30) 50% & 1+1", "기본")).toBe(
      "1호 30,000원~ (10:00~18:30) 50% & 1+1",
    );
  });
});
