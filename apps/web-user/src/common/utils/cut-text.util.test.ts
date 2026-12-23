import { describe, expect, it } from "vitest";
import { cutText } from "./cut-text.util";

describe("cutText", () => {
  it("이모지 한가운데를 자르면 반쪽을 버린다", () => {
    expect(cutText("가나🎂다", 3)).toBe("가나");
    expect(cutText("가나🎂다", 4)).toBe("가나🎂");
    expect(cutText("가나", 10)).toBe("가나");
  });
});
