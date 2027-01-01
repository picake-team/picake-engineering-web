import {
  CakeSizeDisplayName,
  EnableStatus,
  type CakeSizeOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";

const SIZE_NAMES = Object.values(CakeSizeDisplayName);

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

/** "사이즈 추가"로 더할 이름: 지금 가장 큰 사이즈 바로 위. 더 큰 것이 없으면 아직 안 쓴 것 중 가장 큰 것 */
export function nextCakeSizeName(sizes: readonly CakeSizeOptionDto[]): CakeSizeDisplayName {
  const used = new Set(sizes.map((s) => s.displayName));
  const largest = Math.max(-1, ...sizes.map((s) => SIZE_NAMES.indexOf(s.displayName)));
  return (
    SIZE_NAMES.slice(largest + 1).find((name) => !used.has(name)) ??
    [...SIZE_NAMES].reverse().find((name) => !used.has(name)) ??
    CakeSizeDisplayName.SIZE_1
  );
}

/** 사이즈 이름을 바꾼다. 지름이 비었거나 앞 사이즈의 흔한 값 그대로면 새 사이즈 값으로 같이 바꾼다 */
export function renameCakeSize(
  size: CakeSizeOptionDto,
  displayName: CakeSizeDisplayName,
): CakeSizeOptionDto {
  const untouched = !(size.lengthCm > 0) || size.lengthCm === USUAL_LENGTH_CM[size.displayName];
  return {
    ...size,
    displayName,
    lengthCm: untouched ? USUAL_LENGTH_CM[displayName] : size.lengthCm,
  };
}
