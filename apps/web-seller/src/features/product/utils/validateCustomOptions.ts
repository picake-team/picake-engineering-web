import { eunNeun } from "@/apps/web-seller/common/utils/josa.util";
import {
  CustomOptionType,
  EnableStatus,
  type CakeSizeOptionDto,
  type CustomOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import {
  CUSTOM_OPTION_LIMITS,
  RESERVED_CUSTOM_OPTION_NAMES,
} from "@/apps/web-seller/features/product/constants/product.constant";
import { sizeOptionLabel } from "@/apps/web-seller/features/product/utils/cake-size.util";
import { missingSizePrice } from "@/apps/web-seller/features/product/utils/size-price.util";

const isSelectType = (type: CustomOptionType) =>
  type === CustomOptionType.SINGLE_SELECT || type === CustomOptionType.MULTI_SELECT;

const isPriceAllowed = (price: number) =>
  Number.isInteger(price) && price >= 0 && price <= CUSTOM_OPTION_LIMITS.MAX_CHOICE_PRICE;

/**
 * 추가 옵션 1개의 오류 문구 (없으면 undefined)
 * 백엔드 normalizeCustomOptionsForSave와 같은 규칙입니다.
 */
function getOptionError(
  option: CustomOptionDto,
  sameNameCount: number,
  sizes: readonly CakeSizeOptionDto[],
): string | undefined {
  const name = option.name.trim();
  if (!name) return "옵션명을 입력해 주세요.";
  if ((RESERVED_CUSTOM_OPTION_NAMES as readonly string[]).includes(name)) {
    return `'${name}'${eunNeun(name)} 위 '가격과 사이즈'에서 정해 주세요.`;
  }
  if (sameNameCount > 1) return "같은 이름의 옵션이 있어요.";

  if (isSelectType(option.type)) {
    const choices = option.choices ?? [];
    if (choices.length === 0) return "옵션값을 1개 이상 추가해 주세요.";
    // 네이버 상품 가져오기·AI 초안처럼 버튼을 거치지 않고 들어온 것도(서버가 영어 오류로 막았다)
    if (choices.length > CUSTOM_OPTION_LIMITS.MAX_CHOICES) {
      return `옵션값은 ${CUSTOM_OPTION_LIMITS.MAX_CHOICES}개까지 넣을 수 있어요.`;
    }
    if (choices.some((choice) => !choice.label.trim())) return "비어 있는 옵션값이 있어요.";
    const labels = choices.map((choice) => choice.label.trim());
    if (new Set(labels).size !== labels.length) return "같은 이름의 옵션값이 있어요.";
    for (const choice of choices) {
      const missing = missingSizePrice(choice, sizes);
      if (missing) {
        return `'${choice.label.trim()}'의 ${sizeOptionLabel(missing)} 추가금을 넣어 주세요.`;
      }
    }
    const prices = choices.flatMap(
      (choice) => choice.sizePrices?.map(({ price }) => price) ?? [choice.price],
    );
    if (!prices.every(isPriceAllowed)) {
      return `추가금은 0원 ~ ${CUSTOM_OPTION_LIMITS.MAX_CHOICE_PRICE.toLocaleString()}원 사이로 입력해 주세요.`;
    }
    const hasVisibleChoice = choices.some((choice) => choice.visible === EnableStatus.ENABLE);
    if (option.required && option.visible === EnableStatus.ENABLE && !hasVisibleChoice) {
      return "필수 옵션인데 손님에게 보이는 옵션값이 없어요. 이대로면 아무도 주문할 수 없어요.";
    }
    if (option.type === CustomOptionType.MULTI_SELECT && option.maxSelect !== undefined) {
      if (option.maxSelect < 1) return "최대 선택 개수는 1개 이상이어야 해요.";
      if (option.maxSelect > choices.length) {
        return "최대 선택 개수가 옵션값 개수보다 많아요.";
      }
    }
  }

  if (option.type === CustomOptionType.TEXT) {
    if (
      option.maxLength === undefined ||
      option.maxLength < 1 ||
      option.maxLength > CUSTOM_OPTION_LIMITS.MAX_TEXT_LENGTH
    ) {
      return `최대 글자 수는 1 ~ ${CUSTOM_OPTION_LIMITS.MAX_TEXT_LENGTH}자 사이로 입력해 주세요.`;
    }
  }

  if (option.type === CustomOptionType.IMAGE) {
    if (
      option.maxCount === undefined ||
      option.maxCount < 1 ||
      option.maxCount > CUSTOM_OPTION_LIMITS.MAX_IMAGE_COUNT
    ) {
      return `최대 사진 수는 1 ~ ${CUSTOM_OPTION_LIMITS.MAX_IMAGE_COUNT}장 사이로 골라 주세요.`;
    }
  }

  return undefined;
}

/** 옵션별 오류 문구 (인덱스 순서, 오류 없으면 undefined). sizes는 추가금을 사이즈마다 적는 옵션을 볼 때 쓴다 */
export function getCustomOptionErrors(
  options: CustomOptionDto[],
  sizes: readonly CakeSizeOptionDto[] = [],
): (string | undefined)[] {
  const nameCounts = new Map<string, number>();
  for (const option of options) {
    const name = option.name.trim();
    if (name) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }
  return options.map((option) =>
    getOptionError(option, nameCounts.get(option.name.trim()) ?? 0, sizes),
  );
}

/** 추가 옵션 전체에 대한 오류 문구 (폼 errors.customOptions에 넣는 값) */
export function getCustomOptionsError(
  options: CustomOptionDto[],
  sizes: readonly CakeSizeOptionDto[] = [],
): string | undefined {
  if (options.length > CUSTOM_OPTION_LIMITS.MAX_OPTIONS) {
    return `추가 옵션은 최대 ${CUSTOM_OPTION_LIMITS.MAX_OPTIONS}개까지 등록할 수 있어요.`;
  }
  const imageCount = options.filter((option) => option.type === CustomOptionType.IMAGE).length;
  if (imageCount > CUSTOM_OPTION_LIMITS.MAX_IMAGE_OPTIONS) {
    return `사진 받기 옵션은 ${CUSTOM_OPTION_LIMITS.MAX_IMAGE_OPTIONS}개만 만들 수 있어요.`;
  }
  if (getCustomOptionErrors(options, sizes).some(Boolean)) {
    return "추가 옵션에 확인할 것이 있어요.";
  }
  return undefined;
}
