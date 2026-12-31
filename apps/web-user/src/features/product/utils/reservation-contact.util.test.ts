import { describe, expect, it } from "vitest";
import { firstMissingContactField } from "@/apps/web-user/features/product/utils/reservation-contact.util";

const filled = {
  isAuthenticated: true,
  reserverName: "김하늘",
  reserverPhone: "01012345678",
  allAgreed: true,
};

describe("firstMissingContactField — 예약신청을 눌렀을 때 데려갈 곳", () => {
  it("화면 위에서부터 첫 빈 곳, 다 채웠으면 없음", () => {
    expect(firstMissingContactField(filled)).toBeNull();
    const none = { isAuthenticated: true, reserverName: " ", reserverPhone: "", allAgreed: false };
    expect(firstMissingContactField(none)).toBe("name");
    expect(firstMissingContactField({ ...none, reserverName: "김하늘" })).toBe("phone");
    expect(firstMissingContactField({ ...filled, allAgreed: false })).toBe("agreements");
  });

  it("로그인 전에는 예약자 칸을 비워 둬도 된다(가입 정보로 채움)", () => {
    const guest = { isAuthenticated: false, reserverName: "", reserverPhone: "" };
    expect(firstMissingContactField({ ...guest, allAgreed: true })).toBeNull();
    expect(firstMissingContactField({ ...guest, allAgreed: false })).toBe("agreements");
  });
});
