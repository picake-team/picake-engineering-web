import { describe, expect, it } from "vitest";
import {
  CakeSizeDisplayName,
  CustomOptionType,
  EnableStatus,
  type CustomOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import { CUSTOM_OPTION_LIMITS } from "@/apps/web-seller/features/product/constants/product.constant";
import { newCakeSize } from "./cake-size.util";
import { getCustomOptionErrors, getCustomOptionsError } from "./validateCustomOptions";

const selectOption = (count: number): CustomOptionDto => ({
  type: CustomOptionType.SINGLE_SELECT,
  name: "맛",
  required: false,
  visible: EnableStatus.ENABLE,
  choices: Array.from({ length: count }, (_, i) => ({
    label: `맛 ${i + 1}`,
    price: 0,
    visible: EnableStatus.ENABLE,
  })),
});

describe("추가 옵션 검사 — 옵션값 개수(서버와 같은 20개)", () => {
  it("20개까지는 괜찮다", () => {
    expect(getCustomOptionErrors([selectOption(CUSTOM_OPTION_LIMITS.MAX_CHOICES)])).toEqual([
      undefined,
    ]);
  });

  it("21개면 저장 전에 한국어로 알린다(네이버 가져오기·AI 초안으로 들어온 것)", () => {
    expect(getCustomOptionErrors([selectOption(CUSTOM_OPTION_LIMITS.MAX_CHOICES + 1)])).toEqual([
      "옵션값은 20개까지 넣을 수 있어요.",
    ]);
    expect(getCustomOptionsError([selectOption(CUSTOM_OPTION_LIMITS.MAX_CHOICES + 1)])).toBe(
      "추가 옵션에 확인할 것이 있어요.",
    );
  });
});

describe("추가 옵션 검사 — 사이즈마다 다른 추가금", () => {
  const sizes = [
    { ...newCakeSize(CakeSizeDisplayName.SIZE_1), id: "s1" },
    { ...newCakeSize(CakeSizeDisplayName.SIZE_2), id: "s2" },
  ];
  const option = (sizePrices: { sizeId: string; price: number }[]): CustomOptionDto => ({
    ...selectOption(0),
    choices: [{ label: "딸기", price: 0, visible: EnableStatus.ENABLE, sizePrices }],
  });

  it("모든 사이즈의 추가금을 적으면 괜찮다(0원도 된다)", () => {
    const filled = option([
      { sizeId: "s1", price: 0 },
      { sizeId: "s2", price: 7000 },
    ]);
    expect(getCustomOptionErrors([filled], sizes)).toEqual([undefined]);
  });

  it("빠진 사이즈를 이름으로 알린다", () => {
    expect(getCustomOptionErrors([option([{ sizeId: "s1", price: 5000 }])], sizes)).toEqual([
      "'딸기'의 2호 추가금을 넣어 주세요.",
    ]);
  });

  it("사이즈별 추가금도 한도를 본다", () => {
    const tooMuch = option([
      { sizeId: "s1", price: 0 },
      { sizeId: "s2", price: CUSTOM_OPTION_LIMITS.MAX_CHOICE_PRICE + 1 },
    ]);
    expect(getCustomOptionErrors([tooMuch], sizes)[0]).toContain("추가금은 0원");
  });
});
