import { describe, expect, it } from "vitest";
import {
  CakeSizeDisplayName,
  type CakeSizeOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import {
  TWO_TIER,
  newCakeSize,
  nextCakeSize,
  nextCakeSizeName,
  pickCakeSize,
  renameCakeSize,
  setTier,
  sizeOptionLabel,
  sizePeopleLabel,
  sizeShortLabel,
  tierTopSizes,
} from "./cake-size.util";

const names = (...list: CakeSizeDisplayName[]): CakeSizeOptionDto[] => list.map(newCakeSize);
const { DOSIRAK, MINI, SIZE_1, SIZE_2, SIZE_3 } = CakeSizeDisplayName;
const tier = (bottom: CakeSizeDisplayName, top: CakeSizeDisplayName) =>
  setTier(newCakeSize(bottom), bottom, top);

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

describe("2단", () => {
  it("이름은 아래·위를 같이 적는다", () => {
    expect(sizeOptionLabel(tier(SIZE_3, SIZE_1))).toBe("2단 (아래 3호 + 위 1호)");
    expect(sizeShortLabel(tier(SIZE_3, SIZE_1))).toBe("2단 3호+1호");
    expect(sizeOptionLabel(newCakeSize(SIZE_2))).toBe("2호");
    expect(sizeShortLabel(newCakeSize(SIZE_2))).toBe("2호");
  });

  it("지금 사이즈가 아래, 위는 1호로 시작하고 지름은 비운다", () => {
    const picked = pickCakeSize({ ...newCakeSize(SIZE_2), price: 5000 }, TWO_TIER);
    expect(picked).toMatchObject({
      displayName: SIZE_2,
      topDisplayName: SIZE_1,
      lengthCm: 0,
      price: 5000,
    });
  });

  it("아래가 미니면 위도 미니, 쌓을 수 없는 도시락이면 1호부터", () => {
    expect(pickCakeSize(newCakeSize(MINI), TWO_TIER)).toMatchObject({
      displayName: MINI,
      topDisplayName: MINI,
    });
    expect(pickCakeSize(newCakeSize(DOSIRAK), TWO_TIER)).toMatchObject({
      displayName: SIZE_1,
      topDisplayName: SIZE_1,
    });
  });

  it("위는 아래와 같거나 작은 것만, 아래를 줄이면 위도 따라 줄어든다", () => {
    expect(tierTopSizes(SIZE_2)).toEqual([MINI, SIZE_1, SIZE_2]);
    expect(setTier(tier(SIZE_3, SIZE_2), SIZE_1, SIZE_2)).toMatchObject({
      displayName: SIZE_1,
      topDisplayName: SIZE_1,
    });
  });

  it("2단에서 1단으로 바꾸면 위 케이크가 없어지고 지름이 다시 들어간다", () => {
    const single = pickCakeSize(tier(SIZE_3, SIZE_1), SIZE_2);
    expect(single).not.toHaveProperty("topDisplayName");
    expect(single).toMatchObject({ displayName: SIZE_2, lengthCm: 18 });
  });
});

describe("nextCakeSize", () => {
  it("1단 다음은 한 치수 큰 1단", () => {
    expect(nextCakeSize(names(SIZE_1))).toEqual(newCakeSize(SIZE_2));
    expect(nextCakeSize([])).toEqual(newCakeSize(DOSIRAK));
  });

  it("마지막이 2단이면 위는 그대로, 아래만 한 치수 큰 2단", () => {
    expect(sizeShortLabel(nextCakeSize([tier(SIZE_1, SIZE_1)]))).toBe("2단 2호+1호");
    expect(sizeShortLabel(nextCakeSize([tier(SIZE_1, SIZE_1), tier(SIZE_3, SIZE_1)]))).toBe(
      "2단 2호+1호",
    );
  });

  it("그 2단을 다 썼으면 안 쓴 1단", () => {
    const all = [tier(SIZE_1, SIZE_1), tier(SIZE_2, SIZE_1), tier(SIZE_3, SIZE_1)];
    expect(nextCakeSize(all)).toEqual(newCakeSize(DOSIRAK));
  });
});

describe("sizePeopleLabel", () => {
  it("적은 쪽부터, 하나만 적으면 그 수", () => {
    expect(sizePeopleLabel({ minPeople: 2, maxPeople: 4 })).toBe("2~4명");
    expect(sizePeopleLabel({ minPeople: 6, maxPeople: 4 })).toBe("4~6명");
    expect(sizePeopleLabel({ minPeople: 4, maxPeople: 4 })).toBe("4명");
    expect(sizePeopleLabel({ maxPeople: 4 })).toBe("4명");
    expect(sizePeopleLabel({ minPeople: null, maxPeople: null })).toBe("");
  });
});
