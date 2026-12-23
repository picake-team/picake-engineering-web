import { describe, expect, it } from "vitest";
import { BANK_LIST } from "@/apps/web-user/common/constants/banks.constant";
import { tossTransferUrl } from "./toss-transfer.util";

describe("tossTransferUrl", () => {
  const read = (url: string) => Object.fromEntries(new URL(url).searchParams);

  it("은행은 한글 짧은 이름, 계좌는 숫자만, 금액은 그대로", () => {
    const url = tossTransferUrl({
      bankName: "NH_NONGHYUP",
      accountNumber: "352-1047-0938 83",
      amount: 41_000,
    });
    expect(url.startsWith("supertoss://send?")).toBe(true);
    expect(read(url)).toEqual({ bank: "농협", accountNo: "3521047093883", amount: "41000" });
  });

  it("어느 은행도 서버 값(영문 대문자)이 그대로 나가지 않는다", () => {
    for (const { value } of BANK_LIST) {
      const { bank } = read(tossTransferUrl({ bankName: value, accountNumber: "1", amount: 1 }));
      expect(bank, value).toMatch(/[가-힣]/);
      expect(bank, value).not.toContain("_");
    }
  });
});
