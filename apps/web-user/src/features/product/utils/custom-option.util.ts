import { withEulReul } from "@/apps/web-user/common/utils/josa.util";
import {
  CustomOptionType,
  VisibleStatus,
  type CakeSizeOption,
  type CustomOption,
  type CustomOptionChoice,
} from "@/apps/web-user/features/product/types/product.type";
import type {
  OrderItemOptionInput,
  SelectedOption,
} from "@/apps/web-user/features/order/types/order.type";

/**
 * 추가 옵션 1개에 대한 구매자 선택값
 * - 선택형·다중선택형: choiceIds
 * - 직접입력형: text
 * - 사진첨부형: 새로 고른 파일(imageFiles) + 이미 업로드된 URL(imageUrls, 옵션 변경 시 기존 사진)
 */
export interface OptionSelection {
  choiceIds?: string[];
  text?: string;
  imageFiles?: File[];
  imageUrls?: string[];
}

/** 옵션 ID → 선택값 */
export type OptionSelections = Record<string, OptionSelection>;

const isSelectType = (type: CustomOptionType) =>
  type === CustomOptionType.SINGLE_SELECT || type === CustomOptionType.MULTI_SELECT;

/** 구매자에게 보여줄 옵션 (서버가 걸러 주지만 한 번 더 숨김 제외) */
export function getVisibleCustomOptions(options: CustomOption[] | undefined): CustomOption[] {
  return (options ?? [])
    .filter((option) => option.visible === VisibleStatus.ENABLE)
    .map((option) =>
      option.choices
        ? {
            ...option,
            choices: option.choices.filter((choice) => choice.visible === VisibleStatus.ENABLE),
          }
        : option,
    );
}

/** 사진첨부형 선택값의 사진 수 (기존 URL + 새 파일) */
export function getImageCount(selection: OptionSelection | undefined): number {
  return (selection?.imageUrls?.length ?? 0) + (selection?.imageFiles?.length ?? 0);
}

/** 선택값이 비어 있지 않은지 (서버와 같은 기준: 공백 문구는 비어 있음) */
export function hasSelectionValue(option: CustomOption, selection: OptionSelection | undefined) {
  if (!selection) return false;
  if (isSelectType(option.type)) return (selection.choiceIds?.length ?? 0) > 0;
  if (option.type === CustomOptionType.TEXT) return (selection.text?.trim() ?? "") !== "";
  return getImageCount(selection) > 0;
}

/** 아직 채우지 않은 첫 필수 옵션 (없으면 undefined) */
export function findMissingRequiredOption(
  options: CustomOption[],
  selections: OptionSelections,
): CustomOption | undefined {
  return options.find(
    (option) => option.required && !hasSelectionValue(option, selections[option.id]),
  );
}

/**
 * 고른 사이즈에서의 옵션값 추가금. 사이즈마다 다르지 않거나 그 사이즈 금액이 없으면 price.
 * 서버 choicePriceForSize와 같은 규칙이어야 한다 — 금액이 다르면 서버가 주문을 거절한다.
 */
export function choicePriceForSize(
  choice: Pick<CustomOptionChoice, "price" | "sizePrices">,
  sizeId: string | null | undefined,
): number {
  return choice.sizePrices?.find((item) => item.sizeId === sizeId)?.price ?? choice.price;
}

/**
 * 옵션값 옆 추가금 글: "+5,000원". 사이즈를 아직 안 골랐는데 사이즈마다 다르면 "+5,000원~".
 * 추가금이 없으면 undefined
 */
export function choicePriceLabel(
  choice: Pick<CustomOptionChoice, "price" | "sizePrices">,
  sizeId: string | null | undefined,
  /** 지금 고를 수 있는 사이즈(숨긴 사이즈의 금액은 보지 않는다) */
  sizes: Pick<CakeSizeOption, "id">[],
): string | undefined {
  const isPicked = sizes.some((size) => size.id === sizeId);
  const prices =
    isPicked || sizes.length === 0
      ? [choicePriceForSize(choice, sizeId)]
      : sizes.map((size) => choicePriceForSize(choice, size.id));
  const lowest = Math.min(...prices);
  const highest = Math.max(...prices);
  if (highest <= 0) return undefined;
  return `+${lowest.toLocaleString()}원${lowest === highest ? "" : "~"}`;
}

/**
 * 아직 안 고른 목록에 보이는 글: "맛을 선택해주세요".
 * 사장님이 이름을 "보석함 디자인 선택"처럼 적으면 "선택을 선택해주세요"가 되므로 끝의 "선택"은 뺀다
 */
export function choicePrompt(optionName: string): string {
  const name = optionName.trim();
  return `${withEulReul(name.replace(/\s+선택$/, ""))} 선택해주세요`;
}

/** 추가 옵션 금액 합계 (1개 기준). 서버 normalizeSelectedOptions와 같은 계산입니다. */
export function calculateOptionsPrice(
  options: CustomOption[],
  selections: OptionSelections,
  /** 고른 사이즈. 사이즈마다 추가금이 다른 옵션이 있다 */
  sizeId: string | null | undefined,
): number {
  return options.reduce((sum, option) => {
    if (!isSelectType(option.type)) return sum;
    const selected = new Set(selections[option.id]?.choiceIds ?? []);
    return (
      sum +
      (option.choices ?? [])
        .filter((choice) => selected.has(choice.id))
        .reduce((choiceSum, choice) => choiceSum + choicePriceForSize(choice, sizeId), 0)
    );
  }, 0);
}

/** 항목 1개 가격 = 판매가 + 사이즈 + 추가 옵션(맛 포함) (서버 itemPrice와 같은 계산) */
export function calculateItemPrice(params: {
  basePrice: number;
  sizePrice?: number;
  optionsPrice?: number;
}): number {
  return params.basePrice + (params.sizePrice ?? 0) + (params.optionsPrice ?? 0);
}

/**
 * 주문 API 요청용 옵션 입력으로 변환합니다. 비어 있는 선택값은 보내지 않습니다.
 * @param uploadedImageUrls 옵션 ID → 새로 업로드한 사진 URL (기존 imageUrls 뒤에 붙음)
 */
export function toOrderItemOptionInputs(
  options: CustomOption[],
  selections: OptionSelections,
  uploadedImageUrls: Record<string, string[]> = {},
): OrderItemOptionInput[] {
  const inputs: OrderItemOptionInput[] = [];
  for (const option of options) {
    const selection = selections[option.id];
    if (isSelectType(option.type)) {
      const validIds = new Set((option.choices ?? []).map((choice) => choice.id));
      const choiceIds = (selection?.choiceIds ?? []).filter((id) => validIds.has(id));
      if (choiceIds.length > 0) inputs.push({ optionId: option.id, choiceIds });
    } else if (option.type === CustomOptionType.TEXT) {
      const text = selection?.text?.trim();
      if (text) inputs.push({ optionId: option.id, text });
    } else {
      const imageUrls = [...(selection?.imageUrls ?? []), ...(uploadedImageUrls[option.id] ?? [])];
      if (imageUrls.length > 0) inputs.push({ optionId: option.id, imageUrls });
    }
  }
  return inputs;
}

/**
 * 주문 전(확인 화면) 표시용: 현재 선택값을 주문 스냅샷과 같은 모양으로 만듭니다.
 * 사진은 미리보기 URL을 넘겨받아 imageUrls에 넣습니다.
 */
export function toSelectedOptionPreviews(
  options: CustomOption[],
  selections: OptionSelections,
  sizeId: string | null | undefined,
  previewUrls: Record<string, string[]> = {},
): SelectedOption[] {
  const previews: SelectedOption[] = [];
  for (const option of options) {
    const selection = selections[option.id];
    if (!hasSelectionValue(option, selection)) continue;
    const base = { optionId: option.id, type: option.type, name: option.name };
    if (isSelectType(option.type)) {
      const selected = new Set(selection?.choiceIds ?? []);
      const choices = (option.choices ?? [])
        .filter((choice) => selected.has(choice.id))
        .map((choice) => ({
          id: choice.id,
          label: choice.label,
          price: choicePriceForSize(choice, sizeId),
        }));
      previews.push({
        ...base,
        choices,
        price: choices.reduce((sum, choice) => sum + choice.price, 0),
      });
    } else if (option.type === CustomOptionType.TEXT) {
      previews.push({ ...base, text: selection?.text?.trim(), price: 0 });
    } else {
      previews.push({
        ...base,
        imageUrls: [...(selection?.imageUrls ?? []), ...(previewUrls[option.id] ?? [])],
        price: 0,
      });
    }
  }
  return previews;
}

const formatImageCount = (count: number) => `사진 ${count}장`;

/** 주문 스냅샷 → 화면에 그대로 쓸 한 줄 값 (사진은 "사진 N장") */
export function formatSelectedOptionValue(option: SelectedOption): string {
  if (option.type === CustomOptionType.TEXT) return option.text ?? "";
  if (option.type === CustomOptionType.IMAGE)
    return formatImageCount(option.imageUrls?.length ?? 0);
  return (option.choices ?? []).map((choice) => choice.label).join(", ");
}

/**
 * 주문 전(확인 화면) 한 줄 값. 사진은 아직 올리지 않은 새 사진(imageFiles)까지 센다.
 * 새 사진은 "예약신청"을 누를 때 올라가므로, 미리보기 URL 없이 만든 미리보기(imageUrls)에는 들어 있지 않다.
 */
export function formatPreviewOptionValue(
  preview: SelectedOption,
  selection: OptionSelection | undefined,
): string {
  if (preview.type === CustomOptionType.IMAGE) return formatImageCount(getImageCount(selection));
  return formatSelectedOptionValue(preview);
}

/** 주문 스냅샷 → 옵션 변경 화면의 초기 선택값 */
export function selectedOptionsToSelections(selectedOptions: SelectedOption[]): OptionSelections {
  const selections: OptionSelections = {};
  for (const option of selectedOptions) {
    if (isSelectType(option.type)) {
      selections[option.optionId] = { choiceIds: (option.choices ?? []).map((c) => c.id) };
    } else if (option.type === CustomOptionType.TEXT) {
      selections[option.optionId] = { text: option.text ?? "" };
    } else {
      selections[option.optionId] = { imageUrls: option.imageUrls ?? [] };
    }
  }
  return selections;
}

/** 주문 항목 대표 이미지가 없을 때 쓰는 첫 첨부 사진 */
export function getFirstOptionImageUrl(selectedOptions: SelectedOption[] | undefined) {
  return selectedOptions?.find((option) => (option.imageUrls?.length ?? 0) > 0)?.imageUrls?.[0];
}

/**
 * 주문 항목 한 줄 요약: "1호(+5,000원) / 초코 / 큰초(+1,000원)". 추가금이 없으면 이름만 쓴다
 * 사이즈와 고르는 옵션값(맛 등)만 넣는다 (문구·사진은 길어서 상세에서만 표시)
 */
export function formatOrderItemSummary(item: {
  sizeDisplayName?: string;
  sizePrice?: number;
  selectedOptions?: SelectedOption[];
}): string {
  const withPrice = (label: string, price?: number) =>
    price ? `${label}(+${price.toLocaleString()}원)` : label;
  const choiceLabels = (item.selectedOptions ?? []).flatMap((option) =>
    (option.choices ?? []).map((choice) => withPrice(choice.label, choice.price)),
  );
  return [item.sizeDisplayName && withPrice(item.sizeDisplayName, item.sizePrice), ...choiceLabels]
    .filter(Boolean)
    .join(" / ");
}
