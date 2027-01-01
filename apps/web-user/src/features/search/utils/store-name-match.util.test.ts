import { describe, expect, it } from "vitest";
import { isStoreNameMatch, pickNamedStores } from "./store-name-match.util";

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

describe("pickNamedStores", () => {
  const stores = [
    { name: "마음샘플케이크", address: "경기 수원시 장안구 정자동 1", roadAddress: "" },
    { name: "샘플 하우스", address: "서울 강남구 역삼동 1", roadAddress: "" },
  ];
  const names = (term: string) => pickNamedStores(stores, term).map((store) => store.name);

  it("동네를 앞뒤로 붙여 적어도 그 가게다", () => {
    expect(names("장안구 마음샘플")).toEqual(["마음샘플케이크"]);
    expect(names("마음샘플 수원")).toEqual(["마음샘플케이크"]);
    expect(names("강남 샘플")).toEqual(["샘플 하우스"]);
  });

  it("동네만 적거나 동네와 흔한 말만 적으면 가게를 찾는 것이 아니다", () => {
    expect(names("수원")).toEqual([]);
    expect(names("수원 떡케이크")).toEqual([]);
    expect(names("강남 마음샘플")).toEqual([]);
  });
});
