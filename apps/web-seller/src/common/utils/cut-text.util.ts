/** 글을 앞에서 max칸까지 자른다. 이모지 한가운데면 반쪽("�")을 버린다 */
export function cutText(text: string, max: number): string {
  const cut = text.slice(0, max);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}
