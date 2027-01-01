import { describe, expect, it } from "vitest";
import {
  CakeSizeDisplayName,
  CustomOptionType,
  EnableStatus,
  type CakeSizeOptionDto,
  type CustomOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import { defaultProductForm } from "@/apps/web-seller/features/product/utils/product-form.util";
import { newCakeSize } from "@/apps/web-seller/features/product/utils/cake-size.util";
import {
  choicePriceAt,
  linkSizePrices,
  mergeSizePrices,
  missingSizePrice,
  pricedBySize,
  renumberSizes,
  setChoicePriceAt,
  splitPriceBySize,
  withSizeIds,
} from "./size-price.util";

const size = (id: string | undefined, name: CakeSizeDisplayName): CakeSizeOptionDto => ({
  ...newCakeSize(name),
  id,
});
const S1 = size("size_1", CakeSizeDisplayName.SIZE_1);
const S2 = size("size_2", CakeSizeDisplayName.SIZE_2);
const S3 = size("size_3", CakeSizeDisplayName.SIZE_3);

const option = (choices: CustomOptionDto["choices"]): CustomOptionDto => ({
  visible: EnableStatus.ENABLE,
  type: CustomOptionType.SINGLE_SELECT,
  name: "맛 변경",
  required: false,
  choices,
});
const choice = (sizePrices?: { sizeId: string; price: number }[]) => ({
  visible: EnableStatus.ENABLE,
  label: "딸기",
  price: 5000,
  ...(sizePrices ? { sizePrices } : {}),
});

describe("켜고 끄기", () => {
  it("켜면 모든 사이즈가 지금 추가금으로 시작하고, 끄면 사이즈별 금액이 없어진다", () => {
    const on = splitPriceBySize(option([choice()]), [S1, S2]);
    expect(pricedBySize(on)).toBe(true);
    expect(on.choices?.[0].sizePrices).toEqual([
      { sizeId: "size_1", price: 5000 },
      { sizeId: "size_2", price: 5000 },
    ]);
    const off = mergeSizePrices(on);
    expect(pricedBySize(off)).toBe(false);
    expect(off.choices?.[0]).toEqual(choice());
  });

  it("번호가 없는 새 사이즈에는 서로 다른 번호를 붙이고, 있는 번호는 그대로 둔다", () => {
    const sizes = withSizeIds([
      S1,
      size(undefined, CakeSizeDisplayName.SIZE_2),
      size(undefined, CakeSizeDisplayName.SIZE_3),
    ]);
    expect(sizes[0]).toBe(S1);
    expect(new Set(sizes.map((s) => s.id)).size).toBe(3);
    expect(sizes.every((s) => s.id)).toBe(true);
  });
});

describe("한 사이즈 금액 고치기", () => {
  it("그 사이즈만 바뀌고, 비우면 안 적은 것이 된다", () => {
    const sizes = [S1, S2];
    const start = splitPriceBySize(option([choice()]), sizes).choices![0];
    const changed = setChoicePriceAt(start, sizes, "size_2", 7000);
    expect(choicePriceAt(changed, "size_1")).toBe(5000);
    expect(choicePriceAt(changed, "size_2")).toBe(7000);
    expect(missingSizePrice(changed, sizes)).toBeUndefined();
    const emptied = setChoicePriceAt(changed, sizes, "size_2", undefined);
    expect(missingSizePrice(emptied, sizes)).toBe(S2);
  });

  it("사이즈마다 적지 않는 옵션값은 어느 사이즈든 같은 추가금", () => {
    expect(choicePriceAt(choice(), "size_9")).toBe(5000);
    expect(missingSizePrice(choice(), [S1, S2])).toBeUndefined();
  });
});

describe("사이즈 목록이 바뀐 뒤", () => {
  const form = {
    ...defaultProductForm,
    cakeSizeOptions: [S1, S2],
    customOptions: [
      option([
        choice([
          { sizeId: "size_1", price: 5000 },
          { sizeId: "size_2", price: 7000 },
        ]),
      ]),
    ],
  };

  it("지운 사이즈의 금액은 버린다", () => {
    const next = linkSizePrices({ ...form, cakeSizeOptions: [S2] });
    expect(next.customOptions[0].choices?.[0].sizePrices).toEqual([
      { sizeId: "size_2", price: 7000 },
    ]);
  });

  it("더한 사이즈에는 번호를 붙이고, 금액은 비어 있다고 알린다", () => {
    const added = size(undefined, CakeSizeDisplayName.SIZE_3);
    const next = linkSizePrices({ ...form, cakeSizeOptions: [S1, S2, added] });
    const third = next.cakeSizeOptions[2];
    expect(third.id).toMatch(/^size_/);
    expect(missingSizePrice(next.customOptions[0].choices![0], next.cakeSizeOptions)).toBe(third);
  });

  it("사이즈마다 다른 추가금이 없으면 폼을 그대로 돌려준다", () => {
    const plain = { ...form, customOptions: [option([choice()])] };
    expect(linkSizePrices(plain)).toBe(plain);
  });
});

describe("다른 상품에서 복사", () => {
  it("사이즈에 새 번호를 붙이고 추가금이 새 번호를 가리킨다", () => {
    const { sizes, options } = renumberSizes(
      [S1, S3],
      [
        option([
          choice([
            { sizeId: "size_1", price: 5000 },
            { sizeId: "size_3", price: 10000 },
          ]),
        ]),
      ],
    );
    expect(sizes.map((s) => s.displayName)).toEqual(["1호", "3호"]);
    expect(sizes.some((s) => s.id === "size_1" || s.id === "size_3")).toBe(false);
    expect(choicePriceAt(options[0].choices![0], sizes[0].id)).toBe(5000);
    expect(choicePriceAt(options[0].choices![0], sizes[1].id)).toBe(10000);
  });
});
