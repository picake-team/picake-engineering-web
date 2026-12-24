import { describe, expect, it } from "vitest";
import { toInstagramId, toKakaoChannelId } from "./contact-channel.util";

describe("손님 연락 채널에 적은 값", () => {
  it.each([
    ["_xeaCon", "_xeaCon"],
    [" @_xeaCon ", "_xeaCon"],
    ["pf.kakao.com/_xeaCon", "_xeaCon"],
    ["https://pf.kakao.com/_xeaCon/chat", "_xeaCon"],
    ["달콤케이크", null],
    ["@달콤케이크", null],
    ["https://open.kakao.com/o/sAbCdEf", null],
  ])("카카오톡 채널 %s → %s", (raw, expected) => {
    expect(toKakaoChannelId(raw)).toBe(expected);
  });

  it.each([
    ["picake_app", "picake_app"],
    ["@picake.app", "picake.app"],
    ["https://www.instagram.com/picake_app?igsh=MXg%3D&utm_source=qr", "picake_app"],
    ["instagram.com/picake_app/", "picake_app"],
    ["Instagram.com/@picake_app", "picake_app"],
    ["https://www.instagram.com/p/DAbCdEf/", null],
    ["https://www.instagram.com/share/BAbCdEf", null],
    ["https://www.instagram.com/accounts/login/", null],
    ["달콤케이크", null],
    ["picake app", null],
  ])("인스타그램 %s → %s", (raw, expected) => {
    expect(toInstagramId(raw)).toBe(expected);
  });
});
