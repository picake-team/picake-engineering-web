import type { CakeSizeOption } from "@/apps/web-user/features/product/types/product.type";

/**
 * 사이즈 이름. 2단이면 "2단 (아래 1호 + 위 1호)".
 * 주문에 남는 이름(서버 product-size-option.util)·사장님 웹(cake-size.util)과 글자까지 같아야 한다.
 */
export function sizeOptionLabel(
  size: Pick<CakeSizeOption, "displayName" | "topDisplayName">,
): string {
  return size.topDisplayName
    ? `2단 (아래 ${size.displayName} + 위 ${size.topDisplayName})`
    : size.displayName;
}

/** 자리가 좁은 곳의 짧은 이름: "2단 3호+1호" */
export function sizeShortLabel(
  size: Pick<CakeSizeOption, "displayName" | "topDisplayName">,
): string {
  return size.topDisplayName ? `2단 ${size.displayName}+${size.topDisplayName}` : size.displayName;
}

/** 몇 명이 먹는지 "2~4명"·"4명". 사장님이 적지 않았으면 빈 글 */
export function sizePeopleLabel(size: Pick<CakeSizeOption, "minPeople" | "maxPeople">): string {
  const { minPeople, maxPeople } = size;
  if (!minPeople || !maxPeople) return "";
  return minPeople === maxPeople ? `${maxPeople}명` : `${minPeople}~${maxPeople}명`;
}

/** 이름 옆에 작게 붙는 글: "2~4명 · 디자인 포함" */
export function sizeNote(
  size: Pick<CakeSizeOption, "minPeople" | "maxPeople" | "description">,
): string {
  return [sizePeopleLabel(size), size.description].filter(Boolean).join(" · ");
}

/** 지름 "15cm". 2단은 지름이 두 개라 적지 않는다 */
export function sizeLengthLabel(size: Pick<CakeSizeOption, "topDisplayName" | "lengthCm">): string {
  return size.topDisplayName || !(size.lengthCm > 0) ? "" : `${size.lengthCm}cm`;
}

/** 예약 창 목록에서 이름 옆에 붙는 글: "15cm · 2~4명" */
export function sizeChoiceNote(
  size: Pick<
    CakeSizeOption,
    "topDisplayName" | "lengthCm" | "minPeople" | "maxPeople" | "description"
  >,
): string {
  return [sizeLengthLabel(size), sizeNote(size)].filter(Boolean).join(" · ");
}

/**
 * 그 사이즈로 사면 내는 값. 사장님은 "판매가에 더할 돈"으로 적지만, 손님에게는 더한 값을 보인다
 * (상품 상세 사이즈 표와 예약 창 목록이 같은 글이어야 한다)
 */
export function sizePriceLabel(salePrice: number, size: Pick<CakeSizeOption, "price">): string {
  return `${(salePrice + size.price).toLocaleString()}원`;
}

/** 이름으로 아는 흔한 지름(cm). 사장님 웹 USUAL_LENGTH_CM과 같게 */
const USUAL_LENGTH_CM: Record<string, number> = {
  도시락: 10,
  미니: 12,
  "1호": 15,
  "2호": 18,
  "3호": 21,
};

const CIRCLE_PX_PER_CM = 4;
const CIRCLE_MIN_PX = 40;
const CIRCLE_MAX_PX = 96;

/**
 * 사이즈 그림의 동그라미 크기(px). 지름에 비례해서 3호만 있는 상품이 1호보다 크게 보이고, 다른 상품과도 견줄 수 있다.
 * 2단은 바깥이 아래 케이크, 안쪽(inner)이 위 케이크 — 같은 호수를 쌓아도 두 줄로 보이게 조금 작게 그린다
 */
export function sizeCirclePx(
  size: Pick<CakeSizeOption, "displayName" | "topDisplayName" | "lengthCm">,
): { outer: number; inner: number | null } {
  const px = (cm: number) =>
    Math.min(CIRCLE_MAX_PX, Math.max(CIRCLE_MIN_PX, Math.round(cm * CIRCLE_PX_PER_CM)));
  const usual = USUAL_LENGTH_CM[size.displayName] ?? USUAL_LENGTH_CM["1호"];
  if (!size.topDisplayName) {
    return { outer: px(size.lengthCm > 0 ? size.lengthCm : usual), inner: null };
  }
  const outer = px(usual);
  const top = (USUAL_LENGTH_CM[size.topDisplayName] ?? usual) * CIRCLE_PX_PER_CM;
  return { outer, inner: Math.min(top, outer - 16) };
}
