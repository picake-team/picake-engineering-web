/**
 * 한국어 조사 고르기. 이름 끝의 괄호·따옴표·문장부호·이모지는 건너뛰고 소리로 고른다.
 * 숫자는 읽는 소리("2"는 이 → 를, "3"은 삼 → 을), 영어는 m·n·ng·l로 끝나면 받침이 있다고 본다("Topping을").
 * 그 밖의 영어는 받침이 없다고 본다("Cake를"). 사장님 웹 `common/utils/josa.util.ts`와 규칙이 같다.
 */
type Final = "none" | "rieul" | "other";

/** 영·일·이·삼·사·오·육·칠·팔·구(끝자리 0은 십·백·천·만 모두 받침이 있다) */
const DIGIT_FINAL: Final[] = [
  "other",
  "rieul",
  "none",
  "other",
  "none",
  "none",
  "other",
  "rieul",
  "rieul",
  "none",
];

export function finalSoundOf(word: string): Final {
  const bare = word.replace(/[^\p{L}\p{N}]+$/u, "");
  const ch = bare.slice(-1);
  if (!ch) return "none";
  const syllable = ch.charCodeAt(0) - 0xac00;
  if (syllable >= 0 && syllable <= 11171) {
    const jong = syllable % 28;
    return jong === 0 ? "none" : jong === 8 ? "rieul" : "other";
  }
  if (/[0-9]/.test(ch)) return DIGIT_FINAL[Number(ch)];
  if (/l$/i.test(bare)) return "rieul";
  if (/(m|n|ng)$/i.test(bare)) return "other";
  return "none";
}

/** "맛을", "사이즈를" — 이름 뒤 을/를을 받침에 맞춰 붙인다("을(를)" 대신) */
export function withEulReul(word: string): string {
  return `${word}${finalSoundOf(word) === "none" ? "를" : "을"}`;
}

/** "구름베이커리와", "케이크샵과" — 받침에 맞춰 와/과 */
export function withWaGwa(word: string): string {
  return `${word}${finalSoundOf(word) === "none" ? "와" : "과"}`;
}

/** "구름베이커리로", "케이크샵으로"(ㄹ 받침은 "로") */
export function withRo(word: string): string {
  return `${word}${finalSoundOf(word) === "other" ? "으로" : "로"}`;
}
