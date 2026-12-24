import { describe, expect, it } from "vitest";
import { toBusinessNoDigits, toStartDateDigits } from "./business-input.util";

describe("사업자 정보 칸에 붙여 넣은 값", () => {
  it.each([
    ["123-45-67890", "1234567890"],
    [" 123 45 67890 ", "1234567890"],
    ["사업자등록번호: 123-45-67890", "1234567890"],
    ["1234567890123", "1234567890"],
    ["", ""],
  ])("사업자등록번호 %s → %s", (raw, expected) => {
    expect(toBusinessNoDigits(raw)).toBe(expected);
  });

  it.each([
    ["2023-05-12", "20230512"],
    ["2023.05.12", "20230512"],
    ["2023. 5. 2.", "20230502"],
    ["2023년 5월 12일", "20230512"],
    ["개업연월일 : 2023 년 05 월 12 일", "20230512"],
    ["20230512", "20230512"],
    ["2023051", "2023051"],
    ["2023-05", "202305"],
    ["", ""],
  ])("개업일 %s → %s", (raw, expected) => {
    expect(toStartDateDigits(raw)).toBe(expected);
  });
});
