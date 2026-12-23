import { eunNeun } from "@/apps/web-seller/common/utils/josa.util";
import {
  CustomOptionType,
  EnableStatus,
  type CustomOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import {
  CUSTOM_OPTION_LIMITS,
  RESERVED_CUSTOM_OPTION_NAMES,
} from "@/apps/web-seller/features/product/constants/product.constant";

const isSelectType = (type: CustomOptionType) =>
  type === CustomOptionType.SINGLE_SELECT || type === CustomOptionType.MULTI_SELECT;

/**
 * 추가 옵션 1개의 오류 문구 (없으면 undefined)
 * 백엔드 normalizeCustomOptionsForSave와 같은 규칙입니다.
 */
function getOptionError(option: CustomOptionDto, sameNameCount: number): string | undefined {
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
    if (
      choices.some(
        (choice) =>
          !Number.isInteger(choice.price) ||
          choice.price < 0 ||
          choice.price > CUSTOM_OPTION_LIMITS.MAX_CHOICE_PRICE,
      )
    ) {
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

/** 옵션별 오류 문구 (인덱스 순서, 오류 없으면 undefined) */
export function getCustomOptionErrors(options: CustomOptionDto[]): (string | undefined)[] {
  const nameCounts = new Map<string, number>();
  for (const option of options) {
    const name = option.name.trim();
    if (name) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }
  return options.map((option) => getOptionError(option, nameCounts.get(option.name.trim()) ?? 0));
}

/** 추가 옵션 전체에 대한 오류 문구 (폼 errors.customOptions에 넣는 값) */
export function getCustomOptionsError(options: CustomOptionDto[]): string | undefined {
  if (options.length > CUSTOM_OPTION_LIMITS.MAX_OPTIONS) {
    return `추가 옵션은 최대 ${CUSTOM_OPTION_LIMITS.MAX_OPTIONS}개까지 등록할 수 있어요.`;
  }
  const imageCount = options.filter((option) => option.type === CustomOptionType.IMAGE).length;
  if (imageCount > CUSTOM_OPTION_LIMITS.MAX_IMAGE_OPTIONS) {
    return `사진 받기 옵션은 ${CUSTOM_OPTION_LIMITS.MAX_IMAGE_OPTIONS}개만 만들 수 있어요.`;
  }
  if (getCustomOptionErrors(options).some(Boolean)) {
    return "추가 옵션에 확인할 것이 있어요.";
  }
  return undefined;
}
