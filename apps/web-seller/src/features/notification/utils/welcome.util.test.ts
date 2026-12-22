import { describe, expect, it } from "vitest";
import { shouldOpenWelcome } from "./welcome.util";

const base = {
  storeLoaded: true,
  isDemo: false,
  inApp: true,
  pushStatus: "notDetermined",
  seen: false,
};

describe("처음 사용 안내로 보낼지(휴대폰 홈·PC 홈 공용, 12-23 — 아이패드 앱은 PC 홈이라 묻지 않았다)", () => {
  it("앱 안에서 알림을 아직 묻지 않았고 안내를 안 봤으면 보낸다", () => {
    expect(shouldOpenWelcome(base)).toBe(true);
  });

  it("브라우저·이미 물음·이미 봄·예시 스토어·스토어를 아직 못 받음이면 보내지 않는다", () => {
    expect(shouldOpenWelcome({ ...base, inApp: false })).toBe(false);
    expect(shouldOpenWelcome({ ...base, pushStatus: "granted" })).toBe(false);
    expect(shouldOpenWelcome({ ...base, pushStatus: "denied" })).toBe(false);
    expect(shouldOpenWelcome({ ...base, seen: true })).toBe(false);
    expect(shouldOpenWelcome({ ...base, isDemo: true })).toBe(false);
    expect(shouldOpenWelcome({ ...base, storeLoaded: false })).toBe(false);
  });
});
