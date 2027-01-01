import { describe, expect, it } from "vitest";
import { addSearchTags, splitSearchTags } from "./search-tag.util";

describe("splitSearchTags", () => {
  it("이어 적은 #태그를 하나씩 나눈다", () => {
    expect(splitSearchTags("#수원떡케이크 #환갑케이크#칠순케이크")).toEqual([
      "#수원떡케이크",
      "#환갑케이크",
      "#칠순케이크",
    ]);
  });

  it("쉼표·줄바꿈으로도 나누고, 띄어쓰기는 태그 안에 남긴다", () => {
    expect(splitSearchTags("어버이날 케이크, 떡케이크\n앙금꽃")).toEqual([
      "#어버이날 케이크",
      "#떡케이크",
      "#앙금꽃",
    ]);
  });

  it("빈 것·같은 것은 뺀다", () => {
    expect(splitSearchTags(" , ##떡케이크, 떡케이크 ")).toEqual(["#떡케이크"]);
  });
});

describe("addSearchTags", () => {
  it("이미 있는 태그는 다시 넣지 않는다", () => {
    expect(addSearchTags(["#떡케이크"], "떡케이크, 수원")).toEqual(["#떡케이크", "#수원"]);
  });
});
