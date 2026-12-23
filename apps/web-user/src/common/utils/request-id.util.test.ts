import { describe, expect, it } from "vitest";
import { createRequestIdKeeper } from "./request-id.util";

describe("보내기 번호", () => {
  const photo = (name: string) => new File(["x"], name, { lastModified: 1 });

  it("같은 내용을 다시 보내면 같은 번호, 하나라도 바뀌면 새 번호", () => {
    const ids = createRequestIdKeeper();
    const order = { pickup: new Date(0), items: [{ size: "1호", photos: [photo("a.jpg")] }] };
    const first = ids.idFor(order);
    expect(ids.idFor({ ...order, items: [{ size: "1호", photos: [photo("a.jpg")] }] })).toBe(first);
    expect(ids.idFor({ ...order, items: [{ size: "1호", photos: [photo("b.jpg")] }] })).not.toBe(
      first,
    );
    expect(ids.idFor({ ...order, items: [{ size: "2호", photos: [photo("a.jpg")] }] })).not.toBe(
      first,
    );
  });

  it("성공한 뒤 같은 내용을 또 보내면(일부러 두 번 주문) 새 번호", () => {
    const ids = createRequestIdKeeper();
    const first = ids.idFor("같은 주문");
    ids.reset();
    expect(ids.idFor("같은 주문")).not.toBe(first);
  });

  it("서버가 받는 모양이다(영문·숫자 8~64자)", () => {
    expect(createRequestIdKeeper().idFor("x")).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });
});
