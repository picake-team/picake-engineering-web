import {
  CakeSizeDisplayName,
  EnableStatus,
  type CakeSizeOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";

const SIZE_NAMES = Object.values(CakeSizeDisplayName);

/** 2단으로 쌓을 수 있는 사이즈, 작은 것부터(위 케이크는 아래 케이크와 같거나 작다). 서버 TIER_CAKE_SIZES와 같게 */
export const TIER_CAKE_SIZES: readonly CakeSizeDisplayName[] = [
  CakeSizeDisplayName.MINI,
  CakeSizeDisplayName.SIZE_1,
  CakeSizeDisplayName.SIZE_2,
  CakeSizeDisplayName.SIZE_3,
];

/** 사이즈 고르기 목록에서 2단을 가리키는 값 */
export const TWO_TIER = "2단";
/** 사이즈 고르기 목록: 도시락 · 미니 · 1호 · 2호 · 3호 · 2단 */
export const CAKE_SIZE_CHOICES: readonly string[] = [...SIZE_NAMES, TWO_TIER];

/**
 * 사이즈를 고르면 먼저 넣어 두는 지름(cm). 가게마다 조금씩 달라 사장님이 고칠 수 있다.
 * 전에는 0으로 시작해 상품마다 1호 15·2호 18·3호 21을 손으로 넣어야 했다(2027-01-02).
 */
export const USUAL_LENGTH_CM: Record<CakeSizeDisplayName, number> = {
  [CakeSizeDisplayName.DOSIRAK]: 10,
  [CakeSizeDisplayName.MINI]: 12,
  [CakeSizeDisplayName.SIZE_1]: 15,
  [CakeSizeDisplayName.SIZE_2]: 18,
  [CakeSizeDisplayName.SIZE_3]: 21,
};

type NamedSize = Pick<CakeSizeOptionDto, "displayName" | "topDisplayName">;

/**
 * 사이즈 이름. 2단이면 "2단 (아래 1호 + 위 1호)".
 * 주문에 남는 이름(서버 product-size-option.util)·손님 웹(cake-size.util)과 글자까지 같아야 한다.
 */
export function sizeOptionLabel(size: NamedSize): string {
  return size.topDisplayName
    ? `${TWO_TIER} (아래 ${size.displayName} + 위 ${size.topDisplayName})`
    : size.displayName;
}

/** 자리가 좁은 곳의 짧은 이름: "2단 3호+1호" */
export function sizeShortLabel(size: NamedSize): string {
  return size.topDisplayName
    ? `${TWO_TIER} ${size.displayName}+${size.topDisplayName}`
    : size.displayName;
}

/** 몇 명이 먹는지 "2~4명"·"4명". 한 칸만 적으면 그 수(서버가 저장할 때와 같게). 안 적었으면 빈 글 */
export function sizePeopleLabel(size: Pick<CakeSizeOptionDto, "minPeople" | "maxPeople">): string {
  const counts = [size.minPeople, size.maxPeople].filter((n): n is number => !!n);
  if (counts.length === 0) return "";
  const [min, max] = [Math.min(...counts), Math.max(...counts)];
  return min === max ? `${max}명` : `${min}~${max}명`;
}

/** 새 사이즈 한 줄. 지름은 흔한 값으로 먼저 넣는다 */
export function newCakeSize(displayName: CakeSizeDisplayName): CakeSizeOptionDto {
  return {
    visible: EnableStatus.ENABLE,
    displayName,
    lengthCm: USUAL_LENGTH_CM[displayName],
    price: 0,
    description: "",
  };
}

const tierOrder = (name: CakeSizeDisplayName) => TIER_CAKE_SIZES.indexOf(name);

/** 아래 케이크 위에 올릴 수 있는 사이즈 */
export const tierTopSizes = (bottom: CakeSizeDisplayName): readonly CakeSizeDisplayName[] =>
  TIER_CAKE_SIZES.slice(0, tierOrder(bottom) + 1);

/** 2단으로(또는 2단의 아래·위를) 바꾼다. 위가 아래보다 크면 아래와 같게 낮추고, 지름은 비운다 */
export function setTier(
  size: CakeSizeOptionDto,
  bottom: CakeSizeDisplayName,
  top: CakeSizeDisplayName,
): CakeSizeOptionDto {
  return {
    ...size,
    displayName: bottom,
    topDisplayName: tierOrder(top) > tierOrder(bottom) ? bottom : top,
    lengthCm: 0,
  };
}

/** 사이즈 이름을 바꾼다. 지름이 비었거나 앞 사이즈의 흔한 값 그대로면 새 사이즈 값으로 같이 바꾼다 */
export function renameCakeSize(
  size: CakeSizeOptionDto,
  displayName: CakeSizeDisplayName,
): CakeSizeOptionDto {
  const untouched = !(size.lengthCm > 0) || size.lengthCm === USUAL_LENGTH_CM[size.displayName];
  const next = {
    ...size,
    displayName,
    lengthCm: untouched ? USUAL_LENGTH_CM[displayName] : size.lengthCm,
  };
  delete next.topDisplayName;
  return next;
}

/** 목록에서 고른 값으로 바꾼다. 2단을 고르면 지금 사이즈가 아래, 위는 1호(아래가 미니면 미니)부터 */
export function pickCakeSize(size: CakeSizeOptionDto, choice: string): CakeSizeOptionDto {
  if (choice !== TWO_TIER) return renameCakeSize(size, choice as CakeSizeDisplayName);
  if (size.topDisplayName) return size;
  const bottom = tierOrder(size.displayName) < 0 ? CakeSizeDisplayName.SIZE_1 : size.displayName;
  return setTier(size, bottom, CakeSizeDisplayName.SIZE_1);
}

/** 1단 사이즈를 더할 때의 이름: 지금 가장 큰 사이즈 바로 위. 더 큰 것이 없으면 아직 안 쓴 것 중 가장 큰 것 */
export function nextCakeSizeName(sizes: readonly CakeSizeOptionDto[]): CakeSizeDisplayName {
  const used = new Set(sizes.map((s) => s.displayName));
  const largest = Math.max(-1, ...sizes.map((s) => SIZE_NAMES.indexOf(s.displayName)));
  return (
    SIZE_NAMES.slice(largest + 1).find((name) => !used.has(name)) ??
    [...SIZE_NAMES].reverse().find((name) => !used.has(name)) ??
    CakeSizeDisplayName.SIZE_1
  );
}

/** 2단 다음에 더할 2단: 위 케이크는 그대로, 아래만 한 치수 크게. 더 큰 것이 없으면 작은 쪽, 다 썼으면 null */
function nextTier(sizes: readonly CakeSizeOptionDto[], last: CakeSizeOptionDto) {
  const top = last.topDisplayName;
  if (!top) return null;
  const used = new Set(sizes.map(sizeOptionLabel));
  const lastOrder = tierOrder(last.displayName);
  const bottoms = [
    ...TIER_CAKE_SIZES.slice(lastOrder + 1),
    ...TIER_CAKE_SIZES.slice(0, lastOrder).reverse(),
  ].filter((bottom) => tierOrder(bottom) >= tierOrder(top));
  const bottom = bottoms.find(
    (name) => !used.has(sizeOptionLabel({ displayName: name, topDisplayName: top })),
  );
  return bottom ? setTier(newCakeSize(bottom), bottom, top) : null;
}

/** "사이즈 추가"로 더할 한 줄. 마지막 줄이 2단이면 다음 2단, 아니면 다음 1단 */
export function nextCakeSize(sizes: readonly CakeSizeOptionDto[]): CakeSizeOptionDto {
  const last = sizes[sizes.length - 1];
  return (
    (last && nextTier(sizes, last)) ??
    newCakeSize(nextCakeSizeName(sizes.filter((size) => !size.topDisplayName)))
  );
}
