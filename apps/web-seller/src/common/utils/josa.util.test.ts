import { describe, expect, it } from "vitest";
import { euRo, eunNeun, iGa, withEulReul } from "@/apps/web-seller/common/utils/josa.util";

describe("withEulReul", () => {
  it("받침이 있으면 을, 없으면 를", () => {
    expect(withEulReul("무화과 빵")).toBe("무화과 빵을");
    expect(withEulReul("초코 생크림 케이크")).toBe("초코 생크림 케이크를");
  });
  it("숫자는 읽는 소리로(이 → 를, 삼 → 을, 십 → 을)", () => {
    expect(withEulReul("[E2E] 케이크 2")).toBe("[E2E] 케이크 2를");
    expect(withEulReul("케이크 3")).toBe("케이크 3을");
    expect(withEulReul("케이크 10")).toBe("케이크 10을");
  });
  it("끝의 괄호·이모지는 건너뛴다", () => {
    expect(withEulReul("딸기 케이크 (2호)")).toBe("딸기 케이크 (2호)를");
    expect(withEulReul("곰돌이 빵 🧸")).toBe("곰돌이 빵 🧸을");
  });
  it("영어는 m·n·ng·l로 끝나면 받침, 그 밖은 받침 없음", () => {
    expect(withEulReul("Topping")).toBe("Topping을");
    expect(withEulReul("Cake")).toBe("Cake를");
  });
});

describe("eunNeun", () => {
  it("받침이 있으면 은, 없으면 는", () => {
    expect(eunNeun("초 추가(큰 초)")).toBe("는");
    expect(eunNeun("1호")).toBe("는");
    expect(eunNeun("레터링 문구")).toBe("는");
    expect(eunNeun("초코 맛")).toBe("은");
  });
});

describe("iGa", () => {
  it("받침이 있으면 이, 없으면 가", () => {
    expect(iGa("월요일")).toBe("이");
    expect(iGa("21시")).toBe("가");
  });
});

describe("euRo", () => {
  it("받침이 없거나 ㄹ 받침이면 로, 다른 받침이면 으로", () => {
    expect(euRo("초코 무스 케이크")).toBe("로");
    expect(euRo("딸기 롤")).toBe("로");
    expect(euRo("초코 맛")).toBe("으로");
    expect(euRo("Cake")).toBe("로");
    expect(euRo("사이즈 1")).toBe("로");
    expect(euRo("사이즈 3")).toBe("으로");
  });
});
