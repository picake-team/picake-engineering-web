import { describe, expect, it } from "vitest";
import {
  productHrefFrom,
  readProductEntryPoint,
} from "@/apps/web-user/features/product/utils/product-entry-point.util";

describe("상품 화면에 온 곳(view_product_detail entry_point)", () => {
  it("목록이 붙인 주소를 상품 화면이 그대로 읽는다", () => {
    for (const from of ["store", "saved", "recent", "chat", "home", "search", "map"] as const) {
      const href = productHrefFrom("p1", from);
      expect(href).toBe(`/product/p1?entry_point=${from}`);
      expect(readProductEntryPoint(new URL(href, "https://picakes.com").search)).toBe(from);
    }
  });

  it("사장님이 보낸 링크는 link로 센다", () => {
    expect(readProductEntryPoint("?from=link")).toBe("link");
    expect(readProductEntryPoint("from=link&entry_point=home")).toBe("link");
  });

  it("AI가 준 주소는 ai로 센다", () => {
    expect(readProductEntryPoint("?entry_point=ai&utm_source=claude&pickup=2027-01-10T14:00")).toBe(
      "ai",
    );
  });

  it("표시가 없거나 모르는 값이면 home이 아니라 direct로 센다", () => {
    expect(readProductEntryPoint("")).toBe("direct");
    expect(readProductEntryPoint("?entry_point=banner")).toBe("direct");
    // 꾸민 주소로 link·direct를 넣어도 그대로 믿지 않는다
    expect(readProductEntryPoint("?entry_point=link")).toBe("direct");
  });
});
