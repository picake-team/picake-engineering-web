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
