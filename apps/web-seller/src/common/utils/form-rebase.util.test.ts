import { describe, expect, it } from "vitest";
import { changedKeys, rebaseEdits } from "@/apps/web-seller/common/utils/form-rebase.util";

interface Form {
  name: string;
  salesStatus: string;
  tags: string[];
  bankName: string;
  bankAccountNumber: string;
}

const base: Form = {
  name: "딸기 케이크",
  salesStatus: "ENABLE",
  tags: ["딸기"],
  bankName: "KB",
  bankAccountNumber: "111",
};
const BANK = [["bankName", "bankAccountNumber"]] as const;

describe("수정 폼 — 이 화면에서 고친 칸만", () => {
  it("값이 달라진 칸만 고른다(목록은 내용으로 비교)", () => {
    expect([...changedKeys(base, { ...base, tags: ["딸기"] })]).toEqual([]);
    expect([...changedKeys(base, { ...base, name: "초코", tags: ["초코"] })]).toEqual([
      "name",
      "tags",
    ]);
  });

  it("다른 기기에서 판매를 멈춘 뒤 이 화면에서 이름만 고쳐 저장해도 판매중지가 그대로다", () => {
    const latest = { ...base, salesStatus: "DISABLE" };
    expect(rebaseEdits(base, { ...base, name: "초코" }, latest)).toEqual({
      ...base,
      name: "초코",
      salesStatus: "DISABLE",
    });
  });

  it("은행·계좌는 하나만 고쳐도 묶음째 이 화면 값을 쓰고, 손대지 않았으면 새 계좌를 지킨다", () => {
    const latest = { ...base, bankName: "TOSS", bankAccountNumber: "999" };
    expect(rebaseEdits(base, { ...base, name: "초코" }, latest, BANK)).toMatchObject({
      bankName: "TOSS",
      bankAccountNumber: "999",
    });
    expect(rebaseEdits(base, { ...base, bankAccountNumber: "222" }, latest, BANK)).toMatchObject({
      bankName: "KB",
      bankAccountNumber: "222",
    });
  });
});
