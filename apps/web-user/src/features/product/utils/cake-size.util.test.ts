import { describe, expect, it } from "vitest";

import { sizeNote, sizeOptionLabel, sizePeopleLabel, sizeShortLabel } from "./cake-size.util";

describe("sizeOptionLabel", () => {
  it("2단이면 아래·위를 같이 쓰고, 1단이면 이름만 쓴다", () => {
    expect(sizeOptionLabel({ displayName: "3호", topDisplayName: "1호" })).toBe(
      "2단 (아래 3호 + 위 1호)",
    );
    expect(sizeOptionLabel({ displayName: "1호" })).toBe("1호");
    expect(sizeOptionLabel({ displayName: "1호", topDisplayName: null })).toBe("1호");
  });
});

describe("sizeShortLabel", () => {
  it("좁은 자리에서는 두 호수만 쓴다", () => {
    expect(sizeShortLabel({ displayName: "3호", topDisplayName: "1호" })).toBe("2단 3호+1호");
    expect(sizeShortLabel({ displayName: "2호" })).toBe("2호");
  });
});

describe("sizePeopleLabel", () => {
  it("같은 수면 하나로, 다르면 물결로 쓴다", () => {
    expect(sizePeopleLabel({ minPeople: 2, maxPeople: 4 })).toBe("2~4명");
    expect(sizePeopleLabel({ minPeople: 4, maxPeople: 4 })).toBe("4명");
  });

  it("적지 않았으면 비운다", () => {
    expect(sizePeopleLabel({})).toBe("");
    expect(sizePeopleLabel({ minPeople: null, maxPeople: null })).toBe("");
  });
});

describe("sizeNote", () => {
  it("인원과 설명 가운데 있는 것만 잇는다", () => {
    expect(sizeNote({ minPeople: 2, maxPeople: 4, description: "디자인 포함" })).toBe(
      "2~4명 · 디자인 포함",
    );
    expect(sizeNote({ description: "디자인 포함" })).toBe("디자인 포함");
    expect(sizeNote({ minPeople: 2, maxPeople: 4, description: "" })).toBe("2~4명");
    expect(sizeNote({ description: "" })).toBe("");
  });
});
