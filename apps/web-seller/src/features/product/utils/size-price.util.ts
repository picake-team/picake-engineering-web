/**
 * 사이즈마다 다른 추가금(2027-01-02). 떡케이크 맛 변경처럼 큰 사이즈일수록 더 받는 옵션.
 * 옵션 하나를 통째로 켜고 끈다. 켜면 옵션값마다 사이즈별 금액(sizePrices)을 적고, 금액은 사이즈의 id를 가리킨다.
 * 서버(product-custom-option.util)는 금액이 빠진 사이즈가 있으면 막고, 모두 같은 금액이면 추가금 하나로 줄여 저장한다.
 */
import type {
  CakeSizeOptionDto,
  CustomOptionChoiceDto,
  CustomOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import type { ProductForm } from "@/apps/web-seller/features/product/types/product.ui";

/** 이 옵션의 추가금을 사이즈마다 따로 적는지 */
export const pricedBySize = (option: Pick<CustomOptionDto, "choices">): boolean =>
  (option.choices ?? []).some((choice) => choice.sizePrices);

/** 그 사이즈의 추가금. 아직 안 적은 사이즈(나중에 더한 사이즈)는 undefined */
export function choicePriceAt(
  choice: Pick<CustomOptionChoiceDto, "price" | "sizePrices">,
  sizeId: string | undefined,
): number | undefined {
  if (!choice.sizePrices) return choice.price;
  return choice.sizePrices.find((entry) => entry.sizeId === sizeId)?.price;
}

/** 추가금을 아직 안 적은 첫 사이즈 */
export const missingSizePrice = (
  choice: CustomOptionChoiceDto,
  sizes: readonly CakeSizeOptionDto[],
): CakeSizeOptionDto | undefined =>
  sizes.find((size) => choicePriceAt(choice, size.id) === undefined);

/** 옵션값의 한 사이즈 추가금을 바꾼다(비우면 그 사이즈는 안 적은 것) */
export function setChoicePriceAt(
  choice: CustomOptionChoiceDto,
  sizes: readonly CakeSizeOptionDto[],
  sizeId: string,
  price: number | undefined,
): CustomOptionChoiceDto {
  const sizePrices = sizes.flatMap(({ id }) => {
    const next = id === sizeId ? price : choicePriceAt(choice, id);
    return id && next !== undefined ? [{ sizeId: id, price: next }] : [];
  });
  return { ...choice, sizePrices };
}

const newSizeId = () => `size_${Math.random().toString(36).slice(2, 10)}`;

/** 번호가 없는 새 사이즈에 번호를 붙인다(서버가 그대로 쓴다) */
export const withSizeIds = (sizes: readonly CakeSizeOptionDto[]): CakeSizeOptionDto[] =>
  sizes.map((size) => (size.id ? size : { ...size, id: newSizeId() }));

/** 켜기: 모든 사이즈를 지금 추가금으로 채워 둔다 */
export function splitPriceBySize(
  option: CustomOptionDto,
  sizes: readonly CakeSizeOptionDto[],
): CustomOptionDto {
  return {
    ...option,
    choices: (option.choices ?? []).map((choice) => ({
      ...choice,
      sizePrices: sizes.flatMap(({ id }) => (id ? [{ sizeId: id, price: choice.price }] : [])),
    })),
  };
}

/** 끄기: 추가금 하나로 */
export function mergeSizePrices(option: CustomOptionDto): CustomOptionDto {
  return {
    ...option,
    choices: (option.choices ?? []).map((choice) => {
      const next = { ...choice };
      delete next.sizePrices;
      return next;
    }),
  };
}

/** 사이즈 번호를 바꾼 뒤(없어진 사이즈는 null) 추가금이 새 번호를 가리키게 */
function relinkOption(
  option: CustomOptionDto,
  newIdOf: (sizeId: string) => string | null | undefined,
): CustomOptionDto {
  if (!pricedBySize(option)) return option;
  return {
    ...option,
    choices: option.choices?.map((choice) =>
      choice.sizePrices
        ? {
            ...choice,
            sizePrices: choice.sizePrices.flatMap(({ sizeId, price }) => {
              const id = newIdOf(sizeId);
              return id ? [{ sizeId: id, price }] : [];
            }),
          }
        : choice,
    ),
  };
}

/**
 * 사이즈 목록이 바뀐 뒤 추가금과 맞춘다: 새 사이즈에 번호를 붙이고, 없어진 사이즈의 금액은 버린다.
 * 사이즈마다 다른 추가금을 쓰는 옵션이 없으면 그대로 둔다
 */
export function linkSizePrices(form: ProductForm): ProductForm {
  if (!form.customOptions.some(pricedBySize)) return form;
  const cakeSizeOptions = withSizeIds(form.cakeSizeOptions);
  const ids = new Set(cakeSizeOptions.map((size) => size.id));
  return {
    ...form,
    cakeSizeOptions,
    customOptions: form.customOptions.map((option) =>
      relinkOption(option, (id) => (ids.has(id) ? id : null)),
    ),
  };
}

/** 다른 상품에서 복사한 사이즈·옵션에 새 번호를 붙인다(번호는 그 상품 것이라 그대로 쓰지 않는다) */
export function renumberSizes(
  sizes: readonly CakeSizeOptionDto[],
  options: readonly CustomOptionDto[],
): { sizes: CakeSizeOptionDto[]; options: CustomOptionDto[] } {
  const newIds = new Map<string, string>();
  const renumbered = sizes.map((size) => {
    const id = newSizeId();
    if (size.id) newIds.set(size.id, id);
    return { ...size, id };
  });
  return {
    sizes: renumbered,
    options: options.map((option) => relinkOption(option, (id) => newIds.get(id))),
  };
}
