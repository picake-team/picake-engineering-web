import { describe, expect, it } from "vitest";
import { parseHexColor, toneOf } from "@/apps/web-user/features/home/utils/home-top-tone.util";

describe("parseHexColor — 서버가 준 배너 맨 위 색", () => {
  it.each([
    ["#eeeae6", "#EEEAE6"],
    ["#231B18", "#231B18"],
    [null, null],
    [undefined, null],
    ["", null],
    ["#fff", null],
    ["red", null],
    ["#12345G", null],
    ["#231B18; background:url(x)", null],
  ])("%s → %s", (input, expected) => {
    expect(parseHexColor(input)).toBe(expected);
  });
});

describe("toneOf — 바탕색에 더 또렷한 글씨", () => {
  it.each([
    ["#EEEAE6", "light"], // 상용 배너 1(주문서)
    ["#F2F3F8", "light"], // 배너 3(크리스마스)
    ["#231B18", "dark"], // 배너 2(디자인 모음)
    ["#251C16", "dark"], // 배너 4(사장님 앱)
    ["#FF653E", "light"], // 앱 주황이면 검정 글씨가 더 또렷
    ["#3B5BDB", "dark"],
  ])("%s → %s", (hex, tone) => {
    expect(toneOf(hex)).toBe(tone);
  });
});
