/**
 * 서버 값으로 채운 수정 폼이 다른 기기에서 바꾼 것을 되돌리거나, 다시 받은 값에 쓰던 내용을 잃지 않게 하는 도우미(12-23 검토).
 * PC에 상품 수정을 열어 둔 채 휴대폰에서 판매를 멈추고 PC에서 설명만 고쳐 저장하면 다시 판매 중이 됐고,
 * 스토어 수정은 정산 계좌까지 화면을 연 때의 값으로 되돌렸다.
 */

/** 값이 바뀌면 같이 움직여야 하는 칸 묶음(주소·좌표, 은행·계좌·예금주처럼) */
export type FieldGroups<T> = readonly (readonly (keyof T)[])[];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** 처음 값(base)과 달라진 칸. 묶음 가운데 하나라도 달라졌으면 그 묶음 모두 */
export function changedKeys<T extends object>(
  base: T,
  edited: T,
  groups: FieldGroups<T> = [],
): Set<keyof T> {
  const keys = new Set<keyof T>(
    (Object.keys(edited) as (keyof T)[]).filter((key) => !same(edited[key], base[key])),
  );
  for (const group of groups) {
    if (group.some((key) => keys.has(key))) group.forEach((key) => keys.add(key));
  }
  return keys;
}

/** 새로 받은 서버 값(next) 위에 이 화면에서 고친 칸만 얹는다 */
export function rebaseEdits<T extends object>(
  base: T,
  edited: T,
  next: T,
  groups: FieldGroups<T> = [],
): T {
  const out = { ...next };
  for (const key of changedKeys(base, edited, groups)) out[key] = edited[key];
  return out;
}
