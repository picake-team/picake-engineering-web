const plain = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * 번호나 이름으로 찾기. 사람이나 AI는 "1번 핑크 (첫 번째 사진)"을 "1번 핑크"로 줄여 말해서, 뒤에 붙은 설명만 빠졌고
 * 그런 것이 하나뿐이면 그것으로 본다. 둘 이상이거나 이름 가운데가 잘렸으면("초" → "초코") 손님이 고르게 비운다.
 * AI 안내 글에 보이는 "이름 [번호]"를 그대로 적은 것도 받는다
 */
export function findNamed<T extends { id: string }>(
  items: T[],
  wanted: string,
  nameOf: (item: T) => string,
): T | undefined {
  const same =
    items.find((i) => i.id === wanted || wanted.endsWith(`[${i.id}]`)) ??
    items.find((i) => nameOf(i) === wanted);
  const short = plain(wanted);
  if (same || !short) return same;
  const close = items.filter((i) => {
    const name = plain(nameOf(i));
    return name.startsWith(short) && /^($|[ (])/.test(name.slice(short.length));
  });
  return close.length === 1 ? close[0] : undefined;
}
