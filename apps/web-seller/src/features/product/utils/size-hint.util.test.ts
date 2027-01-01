import { describe, expect, it } from "vitest";
import { CakeSizeDisplayName } from "@/apps/web-seller/features/product/types/product.dto";
import { readSizeHint } from "./size-hint.util";

const { MINI, SIZE_1, SIZE_2, SIZE_3 } = CakeSizeDisplayName;
const hint = (
  displayName: CakeSizeDisplayName | null,
  topDisplayName: CakeSizeDisplayName | null,
  description: string | null,
) => ({ displayName, topDisplayName, description });

// 서버 naver-product-suggestion.util.spec의 "이름에서 사이즈 읽기"와 같은 경우들
describe("readSizeHint", () => {
  it("아래·위 호수가 다 적혀 있으면 2단(적은 순서와 상관없이 큰 쪽이 아래)", () => {
    expect(readSizeHint("생신 3호+1호 2단 디자인")).toEqual(hint(SIZE_3, SIZE_1, "3호+1호 2단"));
    expect(readSizeHint("떡케이크 1호 + 2호 2단")).toEqual(hint(SIZE_2, SIZE_1, "1호+2호 2단"));
    expect(readSizeHint("2호+2호 케이크")).toEqual(hint(SIZE_2, SIZE_2, "2호+2호"));
  });

  it("위 호수를 모르면 아래 호수와 몇 단인지만", () => {
    expect(readSizeHint("환갑 1호 2단")).toEqual(hint(SIZE_1, null, "2단"));
    expect(readSizeHint("2단 떡케이크")).toEqual(hint(null, null, "2단"));
  });

  it("3단은 2단으로 넣지 않는다", () => {
    expect(readSizeHint("3호+1호 3단")).toEqual(hint(SIZE_3, null, "3호+1호 3단"));
    expect(readSizeHint("3호+2호+1호 3단")).toEqual(hint(null, null, "3단"));
  });

  it("1단은 그 호수, 둘 이상이거나 없으면 알 수 없다", () => {
    expect(readSizeHint("백설기 2호")).toEqual(hint(SIZE_2, null, null));
    expect(readSizeHint("미니 케이크")).toEqual(hint(MINI, null, null));
    expect(readSizeHint("1호 또는 2호")).toBeNull();
    expect(readSizeHint("11호 케이크")).toBeNull();
    expect(readSizeHint("꽃 떡케이크")).toBeNull();
  });
});
