import { describe, expect, it } from "vitest";
import { validateFileType } from "@/apps/web-seller/features/upload/utils/validator.util";

const file = (name: string, type: string) => new File(["x"], name, { type });

describe("올릴 수 있는 사진인지(이름으로 막지 않는다)", () => {
  it("확장자가 없거나 형식을 모르는 파일은 통과시켜 서버가 내용으로 본다", () => {
    expect(validateFileType(file("1000012345", ""))).toBeNull();
    expect(validateFileType(file("1000012345", "application/octet-stream"))).toBeNull();
    expect(validateFileType(file("케이크.JPG", "image/jpeg"))).toBeNull();
    expect(validateFileType(file("a.heic", "image/heic"))).toBeNull();
  });

  it("사진이 아닌 것이 분명한 파일과 GIF는 먼저 막는다", () => {
    for (const f of [file("메모.pdf", "application/pdf"), file("a.gif", "image/gif")]) {
      expect(validateFileType(f)).toBe("이 파일은 올릴 수 없어요. JPG·PNG 사진으로 골라 주세요.");
    }
  });
});
