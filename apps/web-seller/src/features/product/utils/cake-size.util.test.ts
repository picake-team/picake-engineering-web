import { describe, expect, it } from "vitest";
import {
  CakeSizeDisplayName,
  type CakeSizeOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import { newCakeSize, nextCakeSizeName, renameCakeSize } from "./cake-size.util";

const names = (...list: CakeSizeDisplayName[]): CakeSizeOptionDto[] => list.map(newCakeSize);
const { DOSIRAK, SIZE_1, SIZE_2, SIZE_3 } = CakeSizeDisplayName;

describe("newCakeSize", () => {
  it("흔한 지름을 먼저 넣는다", () => {
    expect(newCakeSize(SIZE_1).lengthCm).toBe(15);
    expect(newCakeSize(SIZE_2).lengthCm).toBe(18);
    expect(newCakeSize(SIZE_3).lengthCm).toBe(21);
  });
});

describe("nextCakeSizeName", () => {
  it("가장 큰 사이즈의 바로 위", () => {
    expect(nextCakeSizeName(names(SIZE_1))).toBe(SIZE_2);
    expect(nextCakeSizeName(names(SIZE_2, SIZE_1))).toBe(SIZE_3);
  });

  it("더 큰 것이 없으면 아직 안 쓴 것 중 가장 큰 것", () => {
    expect(nextCakeSizeName(names(SIZE_3))).toBe(SIZE_2);
    expect(nextCakeSizeName(names(SIZE_3, SIZE_2))).toBe(SIZE_1);
  });

  it("아무것도 없으면 가장 작은 것부터", () => {
    expect(nextCakeSizeName([])).toBe(DOSIRAK);
  });
});

describe("renameCakeSize", () => {
  it("지름을 손대지 않았으면 새 사이즈 값으로 같이 바꾼다", () => {
    expect(renameCakeSize(newCakeSize(SIZE_1), SIZE_2)).toMatchObject({
      displayName: SIZE_2,
      lengthCm: 18,
    });
    expect(renameCakeSize({ ...newCakeSize(SIZE_1), lengthCm: 0 }, SIZE_3).lengthCm).toBe(21);
  });

  it("직접 고친 지름·값·설명은 그대로 둔다", () => {
    const edited = { ...newCakeSize(SIZE_1), lengthCm: 16, price: 5000, description: "2단" };
    expect(renameCakeSize(edited, SIZE_2)).toEqual({ ...edited, displayName: SIZE_2 });
  });
});
