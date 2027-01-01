/**
 * 검색 태그 칸에 적은 글을 태그로 나눈다: 쉼표·#·줄바꿈마다 하나. 띄어쓰기로는 나누지 않는다("어버이날 케이크"는 태그 하나).
 * "#생일케이크 #환갑케이크"처럼 이어 적은 것도 하나씩 나뉜다 — 전에는 태그마다 "추가"를 눌러야 했다(2027-01-02).
 */
export function splitSearchTags(text: string): string[] {
  const tags = text
    .split(/[,，#\n]/)
    .map((tag) => tag.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .map((tag) => `#${tag}`);
  return [...new Set(tags)];
}

/** 이미 있는 태그 뒤에 새 태그만 붙인다 */
export function addSearchTags(current: readonly string[], text: string): string[] {
  const added = splitSearchTags(text).filter((tag) => !current.includes(tag));
  return added.length > 0 ? [...current, ...added] : [...current];
}
