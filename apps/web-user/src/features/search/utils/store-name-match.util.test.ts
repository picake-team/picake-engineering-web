import { describe, expect, it } from "vitest";
import { isStoreNameMatch } from "./store-name-match.util";

describe("isStoreNameMatch", () => {
  it("이름의 한 부분이나 띄어 쓴 이름도 맞다", () => {
    expect(isStoreNameMatch("마음샘플케이크", "마음샘플케이크")).toBe(true);
    expect(isStoreNameMatch("마음샘플케이크", "마음샘플")).toBe(true);
    expect(isStoreNameMatch("마음샘플케이크", "마음 샘플 케이크")).toBe(true);
    expect(isStoreNameMatch("마음샘플케이크", "마음샘플케이크 수원")).toBe(true);
  });

  it("케익으로 적어도 같은 이름이다", () => {
    expect(isStoreNameMatch("마음샘플케이크", "마음샘플케익")).toBe(true);
    expect(isStoreNameMatch("꽃결케익", "꽃결 케이크")).toBe(true);
    expect(isStoreNameMatch("마음샘플케이크", "떡케익")).toBe(false);
  });

  it("케이크처럼 흔한 말이나 한 글자로는 가게를 보이지 않는다", () => {
    expect(isStoreNameMatch("마음샘플케이크", "케이크")).toBe(false);
    expect(isStoreNameMatch("마음샘플케이크", "떡케이크")).toBe(false);
    expect(isStoreNameMatch("마음샘플케이크", "마")).toBe(false);
    expect(isStoreNameMatch("마음샘플케이크", "수원")).toBe(false);
  });
});
