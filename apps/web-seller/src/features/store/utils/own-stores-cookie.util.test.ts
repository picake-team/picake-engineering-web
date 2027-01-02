import { describe, expect, it } from "vitest";
import { buildOwnStoresCookie } from "@/apps/web-seller/features/store/utils/own-stores-cookie.util";

describe("이 브라우저에서 관리하는 스토어 쿠키 (I-119)", () => {
  it("상용·staging에서는 손님 웹과 함께 읽는 picakes.com 쿠키로 적는다", () => {
    for (const host of ["seller.picakes.com", "seller-staging.picakes.com"]) {
      expect(buildOwnStoresCookie(["a", "b"], "", host)).toBe(
        "picake_own_stores=a%2Cb; Path=/; Max-Age=15552000; SameSite=Lax; Domain=picakes.com; Secure",
      );
    }
  });

  it("로컬·미리보기 주소에는 도메인을 붙이지 않는다", () => {
    for (const host of ["localhost", "web-seller.vercel.app", "evilpicakes.com"]) {
      expect(buildOwnStoresCookie(["a"], "", host)).not.toContain("Domain=");
    }
  });

  it("이미 적힌 스토어는 남기고 겹치지 않게, 열 개까지만 적는다", () => {
    const value = (cookie: string) => decodeURIComponent(cookie.split(";")[0].split("=")[1]);
    const current = "ph=1; picake_own_stores=old%2Ca";
    expect(value(buildOwnStoresCookie(["a", "b"], current, "localhost"))).toBe("a,b,old");
    const many = Array.from({ length: 12 }, (_, i) => `s${i}`);
    expect(value(buildOwnStoresCookie(many, current, "localhost")).split(",")).toHaveLength(10);
  });
});
