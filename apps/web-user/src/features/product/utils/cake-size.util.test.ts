import { describe, expect, it } from "vitest";

import {
  sizeChoiceNote,
  sizeCirclePx,
  sizeLengthLabel,
  sizeNote,
  sizeOptionLabel,
  sizePeopleLabel,
  sizePriceLabel,
  sizeShortLabel,
} from "./cake-size.util";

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

describe("sizeLengthLabel·sizeChoiceNote", () => {
  it("지름을 앞에 쓰고 인원·설명을 잇는다", () => {
    expect(sizeLengthLabel({ lengthCm: 15 })).toBe("15cm");
    expect(
      sizeChoiceNote({ lengthCm: 15, minPeople: 2, maxPeople: 4, description: "디자인 포함" }),
    ).toBe("15cm · 2~4명 · 디자인 포함");
    expect(sizeChoiceNote({ lengthCm: 18, description: "" })).toBe("18cm");
  });

  it("2단이거나 지름을 적지 않았으면 지름을 뺀다", () => {
    expect(sizeLengthLabel({ topDisplayName: "1호", lengthCm: 18 })).toBe("");
    expect(sizeLengthLabel({ lengthCm: 0 })).toBe("");
    expect(sizeChoiceNote({ lengthCm: 0, description: "" })).toBe("");
  });
});

describe("sizePriceLabel", () => {
  it("판매가에 사이즈 추가금을 더한 값을 쓰고 +를 붙이지 않는다", () => {
    expect(sizePriceLabel(70000, { price: 0 })).toBe("70,000원");
    expect(sizePriceLabel(70000, { price: 20000 })).toBe("90,000원");
  });
});

describe("sizeCirclePx", () => {
  it("지름이 크면 동그라미도 크다(사이즈가 하나뿐인 상품도 제 크기로)", () => {
    const px = (displayName: string, lengthCm: number) =>
      sizeCirclePx({ displayName, lengthCm }).outer;
    expect([px("도시락", 10), px("1호", 15), px("2호", 18), px("3호", 21)]).toEqual([
      40, 60, 72, 84,
    ]);
    expect(px("3호", 0)).toBe(84);
  });

  it("너무 작거나 큰 지름은 정한 범위 안에서 그린다", () => {
    expect(sizeCirclePx({ displayName: "미니", lengthCm: 5 }).outer).toBe(40);
    expect(sizeCirclePx({ displayName: "특대", lengthCm: 45 }).outer).toBe(96);
  });

  it("2단은 아래 케이크 안에 위 케이크를 그린다", () => {
    expect(sizeCirclePx({ displayName: "3호", topDisplayName: "1호", lengthCm: 0 })).toEqual({
      outer: 84,
      inner: 60,
    });
    expect(sizeCirclePx({ displayName: "1호", topDisplayName: "1호", lengthCm: 0 })).toEqual({
      outer: 60,
      inner: 44,
    });
  });
});
