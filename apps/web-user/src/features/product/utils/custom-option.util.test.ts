import { describe, expect, it } from "vitest";

import {
  CustomOptionType,
  VisibleStatus,
  type CustomOption,
} from "@/apps/web-user/features/product/types/product.type";

import {
  calculateItemPrice,
  calculateOptionsPrice,
  choicePriceForSize,
  choicePriceLabel,
  choicePrompt,
  findMissingRequiredOption,
  formatOrderItemSummary,
  formatPreviewOptionValue,
  formatSelectedOptionValue,
  getVisibleCustomOptions,
  selectedOptionsToSelections,
  toOrderItemOptionInputs,
  toSelectedOptionPreviews,
} from "./custom-option.util";

const OPTIONS: CustomOption[] = [
  {
    id: "opt_candle",
    type: CustomOptionType.SINGLE_SELECT,
    name: "초 추가",
    required: false,
    visible: VisibleStatus.ENABLE,
    choices: [
      { id: "c_none", label: "없음", price: 0, visible: VisibleStatus.ENABLE },
      { id: "c_big", label: "큰초", price: 1000, visible: VisibleStatus.ENABLE },
    ],
  },
  {
    id: "opt_topping",
    type: CustomOptionType.MULTI_SELECT,
    name: "토핑",
    required: false,
    visible: VisibleStatus.ENABLE,
    maxSelect: 2,
    choices: [
      { id: "t_berry", label: "딸기", price: 2000, visible: VisibleStatus.ENABLE },
      { id: "t_blue", label: "블루베리", price: 2500, visible: VisibleStatus.ENABLE },
    ],
  },
  {
    id: "opt_lettering",
    type: CustomOptionType.TEXT,
    name: "레터링 문구",
    required: true,
    visible: VisibleStatus.ENABLE,
    maxLength: 10,
  },
  {
    id: "opt_image",
    type: CustomOptionType.IMAGE,
    name: "참고사진",
    required: false,
    visible: VisibleStatus.ENABLE,
    maxCount: 3,
  },
];

describe("calculateOptionsPrice / calculateItemPrice", () => {
  it("선택한 옵션값의 옵션가를 모두 더한다 (백엔드 itemPrice 계산과 같은 케이스)", () => {
    const optionsPrice = calculateOptionsPrice(
      OPTIONS,
      {
        opt_candle: { choiceIds: ["c_big"] },
        opt_topping: { choiceIds: ["t_blue", "t_berry"] },
        opt_lettering: { text: "축하해" },
      },
      "size_1",
    );
    expect(optionsPrice).toBe(5500);
    expect(calculateItemPrice({ basePrice: 30000, sizePrice: 5000, optionsPrice })).toBe(40500);
  });

  it("상품에 없는 옵션값은 금액에 넣지 않는다", () => {
    expect(
      calculateOptionsPrice(OPTIONS, { opt_candle: { choiceIds: ["c_gone"] } }, undefined),
    ).toBe(0);
  });
});

describe("사이즈마다 추가금이 다른 옵션", () => {
  const berry = {
    id: "c_berry",
    label: "딸기",
    price: 5000,
    sizePrices: [
      { sizeId: "size_1", price: 5000 },
      { sizeId: "size_2", price: 7000 },
      { sizeId: "size_3", price: 10000 },
    ],
    visible: VisibleStatus.ENABLE,
  };
  const FILLING: CustomOption = {
    id: "opt_filling",
    type: CustomOptionType.SINGLE_SELECT,
    name: "필링",
    required: false,
    visible: VisibleStatus.ENABLE,
    choices: [berry],
  };
  const sizes = [{ id: "size_1" }, { id: "size_2" }, { id: "size_3" }];

  it("고른 사이즈의 금액으로 셈하고, 모르는 사이즈면 기본 금액으로 셈한다(서버와 같은 규칙)", () => {
    expect(choicePriceForSize(berry, "size_3")).toBe(10000);
    expect(choicePriceForSize(berry, "size_gone")).toBe(5000);
    expect(choicePriceForSize({ price: 1000 }, "size_3")).toBe(1000);
  });

  it("합계와 확인 화면 금액이 사이즈를 따라간다", () => {
    const selections = { opt_filling: { choiceIds: ["c_berry"] } };
    expect(calculateOptionsPrice([FILLING], selections, "size_2")).toBe(7000);
    expect(calculateOptionsPrice([FILLING], selections, "size_3")).toBe(10000);
    expect(toSelectedOptionPreviews([FILLING], selections, "size_3")[0]).toMatchObject({
      choices: [{ id: "c_berry", label: "딸기", price: 10000 }],
      price: 10000,
    });
  });

  it("사이즈를 고르기 전에는 가장 낮은 금액에 물결을 붙이고, 고르면 그 금액을 보인다", () => {
    expect(choicePriceLabel(berry, "", sizes)).toBe("+5,000원~");
    expect(choicePriceLabel(berry, "size_2", sizes)).toBe("+7,000원");
    expect(choicePriceLabel({ price: 1000 }, "", sizes)).toBe("+1,000원");
    expect(choicePriceLabel({ price: 0 }, "size_1", sizes)).toBeUndefined();
  });

  it("숨긴 사이즈의 금액은 보이지 않고, 0원부터 시작해도 물결로 알린다", () => {
    expect(choicePriceLabel(berry, "", [{ id: "size_2" }, { id: "size_3" }])).toBe("+7,000원~");
    expect(
      choicePriceLabel(
        {
          price: 0,
          sizePrices: [
            { sizeId: "size_1", price: 0 },
            { sizeId: "size_2", price: 3000 },
          ],
        },
        "",
        [{ id: "size_1" }, { id: "size_2" }],
      ),
    ).toBe("+0원~");
  });
});

describe("findMissingRequiredOption", () => {
  it("공백만 입력한 필수 직접입력형은 빠진 것으로 본다", () => {
    expect(findMissingRequiredOption(OPTIONS, { opt_lettering: { text: "   " } })?.id).toBe(
      "opt_lettering",
    );
    expect(findMissingRequiredOption(OPTIONS, { opt_lettering: { text: "축하" } })).toBeUndefined();
  });
});

describe("toOrderItemOptionInputs", () => {
  it("비어 있는 선택값은 빼고, 문구는 앞뒤 공백을 지우고, 사진은 기존 URL 뒤에 새 URL을 붙인다", () => {
    const inputs = toOrderItemOptionInputs(
      OPTIONS,
      {
        opt_candle: { choiceIds: [] },
        opt_topping: { choiceIds: ["t_berry"] },
        opt_lettering: { text: "  축하해 " },
        opt_image: { imageUrls: ["https://cdn/old.png"] },
      },
      { opt_image: ["https://cdn/new.png"] },
    );
    expect(inputs).toEqual([
      { optionId: "opt_topping", choiceIds: ["t_berry"] },
      { optionId: "opt_lettering", text: "축하해" },
      { optionId: "opt_image", imageUrls: ["https://cdn/old.png", "https://cdn/new.png"] },
    ]);
  });
});

describe("toSelectedOptionPreviews / formatSelectedOptionValue", () => {
  it("주문 전 확인 화면에서도 주문 스냅샷과 같은 모양으로 보여준다", () => {
    const previews = toSelectedOptionPreviews(
      OPTIONS,
      {
        opt_candle: { choiceIds: ["c_big"] },
        opt_lettering: { text: "축하해" },
        opt_image: { imageFiles: [new File([""], "a.png")] },
      },
      "size_1",
      { opt_image: ["blob:preview"] },
    );
    expect(previews.map((option) => [option.name, formatSelectedOptionValue(option)])).toEqual([
      ["초 추가", "큰초"],
      ["레터링 문구", "축하해"],
      ["참고사진", "사진 1장"],
    ]);
    expect(previews[0].price).toBe(1000);
  });

  it("확인 화면은 아직 올리지 않은 새 사진도 장수에 센다 (미리보기 URL 없이)", () => {
    const selections = {
      opt_lettering: { text: "축하해" },
      opt_image: { imageUrls: ["https://cdn/old.png"], imageFiles: [new File([""], "a.png")] },
    };
    const previews = toSelectedOptionPreviews(OPTIONS, selections, "size_1");
    expect(
      previews.map((option) => [
        option.name,
        formatPreviewOptionValue(option, selections[option.optionId as keyof typeof selections]),
      ]),
    ).toEqual([
      ["레터링 문구", "축하해"],
      ["참고사진", "사진 2장"],
    ]);
  });
});

describe("selectedOptionsToSelections", () => {
  it("주문 스냅샷을 옵션 변경 화면의 초기 선택값으로 되돌린다", () => {
    expect(
      selectedOptionsToSelections([
        {
          optionId: "opt_candle",
          type: CustomOptionType.SINGLE_SELECT,
          name: "초 추가",
          choices: [{ id: "c_big", label: "큰초", price: 1000 }],
          price: 1000,
        },
        {
          optionId: "opt_image",
          type: CustomOptionType.IMAGE,
          name: "참고사진",
          imageUrls: ["https://cdn/a.png"],
          price: 0,
        },
      ]),
    ).toEqual({
      opt_candle: { choiceIds: ["c_big"] },
      opt_image: { imageUrls: ["https://cdn/a.png"] },
    });
  });
});

describe("getVisibleCustomOptions", () => {
  it("숨김 옵션과 숨김 옵션값을 뺀다", () => {
    const visible = getVisibleCustomOptions([
      { ...OPTIONS[0], choices: [{ ...OPTIONS[0].choices![0], visible: VisibleStatus.DISABLE }] },
      { ...OPTIONS[2], visible: VisibleStatus.DISABLE },
    ]);
    expect(visible).toHaveLength(1);
    expect(visible[0].choices).toEqual([]);
  });
});

describe("choicePrompt", () => {
  it("받침에 맞춰 을/를을 붙인다", () => {
    expect(choicePrompt("맛")).toBe("맛을 선택해주세요");
    expect(choicePrompt("초")).toBe("초를 선택해주세요");
  });

  it("이름이 '선택'으로 끝나면 한 번만 쓴다", () => {
    expect(choicePrompt("보석함 디자인 선택")).toBe("보석함 디자인을 선택해주세요");
    expect(choicePrompt("선택")).toBe("선택을 선택해주세요");
  });
});

describe("formatOrderItemSummary", () => {
  const taste = (label: string, price: number) => ({
    optionId: "taste",
    type: CustomOptionType.SINGLE_SELECT,
    name: "맛",
    price,
    choices: [{ id: "c", label, price }],
  });

  it("추가금이 있는 것만 금액을 붙인다", () => {
    expect(
      formatOrderItemSummary({
        sizeDisplayName: "1호",
        sizePrice: 5000,
        selectedOptions: [taste("초코", 0), taste("큰초", 1000)],
      }),
    ).toBe("1호(+5,000원) / 초코 / 큰초(+1,000원)");
    expect(formatOrderItemSummary({ sizeDisplayName: "1호", sizePrice: 0 })).toBe("1호");
    expect(formatOrderItemSummary({})).toBe("");
  });
});
