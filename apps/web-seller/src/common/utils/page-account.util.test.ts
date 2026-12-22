import { beforeEach, describe, expect, it, vi } from "vitest";

const token = (sub: string) =>
  `x.${Buffer.from(JSON.stringify({ sub, type: "access" })).toString("base64url")}.y`;

describe("다른 탭에서 계정이 바뀌면 옛 화면이 새 계정으로 요청하지 않는다", () => {
  beforeEach(() => vi.resetModules());

  it("처음 본 출입증의 계정이 이 화면의 계정이고, 새로 받은 같은 계정 출입증은 그대로 쓴다", async () => {
    const { isOtherAccountToken } = await import("./page-account.util");
    expect(isOtherAccountToken(token("seller-a"))).toBe(false);
    expect(isOtherAccountToken(token("seller-a"))).toBe(false);
    expect(isOtherAccountToken(token("seller-b"))).toBe(true);
  });

  it("이 탭에서 다른 계정으로 로그인한 것은 막지 않는다", async () => {
    const { isOtherAccountToken, setPageAccount } = await import("./page-account.util");
    isOtherAccountToken(token("seller-a"));
    setPageAccount(token("seller-b"));
    expect(isOtherAccountToken(token("seller-b"))).toBe(false);
    expect(isOtherAccountToken(token("seller-a"))).toBe(true);
  });

  it("읽을 수 없는 출입증은 판단하지 않는다(서버가 401로 답한다)", async () => {
    const { isOtherAccountToken } = await import("./page-account.util");
    isOtherAccountToken(token("seller-a"));
    expect(isOtherAccountToken("not-a-token")).toBe(false);
  });
});
