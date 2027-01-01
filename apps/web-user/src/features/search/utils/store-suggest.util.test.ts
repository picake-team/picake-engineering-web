import { describe, expect, it } from "vitest";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";
import { pickStoreSuggestions, storeSuggestTerm } from "./store-suggest.util";

const store = (name: string) => ({ id: name, name }) as StoreInfo;

describe("storeSuggestTerm", () => {
  it("세 글자부터는 덜 쳐졌을 수 있는 마지막 글자를 빼고 묻는다", () => {
    expect(storeSuggestTerm("마음")).toBe("마음");
    expect(storeSuggestTerm("마음새")).toBe("마음");
    expect(storeSuggestTerm("마음샘ㅍ")).toBe("마음샘");
    expect(storeSuggestTerm(" 마음  샘플 ")).toBe("마음 샘");
  });

  it("한 글자나 케이크 같은 흔한 말을 치는 중에는 묻지 않는다", () => {
    for (const typed of ["", "마", "케이", "케이ㅋ", "케이크", "떡케", "수제케이", "베이커"]) {
      expect(storeSuggestTerm(typed)).toBe("");
    }
  });
});

describe("pickStoreSuggestions", () => {
  const stores = [store("마음샘플케이크"), store("하늘레터링"), store("레터링하우스")];

  it("치는 중인 글자까지 맞춰 이름에 맞는 가게만 고른다", () => {
    expect(pickStoreSuggestions(stores, "마음새", false)).toMatchObject([
      { store: { name: "마음샘플케이크" }, highlight: [0, 3] },
    ]);
    expect(pickStoreSuggestions(stores, "마음샘플케이크", false)).toHaveLength(1);
    expect(pickStoreSuggestions(stores, "수원", false)).toEqual([]);
  });

  it("아는 검색어를 치는 중이면 그 말로 시작하는 가게만 보인다", () => {
    expect(pickStoreSuggestions(stores, "레터링", true).map((row) => row.store.name)).toEqual([
      "레터링하우스",
    ]);
    expect(pickStoreSuggestions(stores, "레터링", false)).toHaveLength(2);
  });

  it("세 곳까지만 보인다", () => {
    const many = ["가", "나", "다", "라"].map((tail) => store(`마음샘플${tail}`));
    expect(pickStoreSuggestions(many, "마음샘플", false)).toHaveLength(3);
  });
});
