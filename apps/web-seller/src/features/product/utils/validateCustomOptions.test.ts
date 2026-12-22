import { describe, expect, it } from "vitest";
import {
  CustomOptionType,
  EnableStatus,
  type CustomOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import { CUSTOM_OPTION_LIMITS } from "@/apps/web-seller/features/product/constants/product.constant";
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
