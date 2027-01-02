/**
 * 한국어 조사 고르기("초코 케이크를", "무화과 빵을"). 이름 끝의 괄호·따옴표·문장부호·이모지는 건너뛰고 소리로 고른다.
 * 숫자는 읽는 소리("2"는 이 → 를, "3"은 삼 → 을), 영어는 m·n·ng·l로 끝나면 받침이 있다고 본다("Topping을").
 * 그 밖의 영어는 받침이 없다고 본다("Cake를") — "을(를)"을 그대로 보이지 않는다(판매자 앱 디자인 기준 "조사").
 * 손님 웹 `common/utils/josa.util.ts`와 규칙이 같다.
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

/** 을/를 */
export function withEulReul(word: string): string {
  return `${word}${finalSoundOf(word) === "none" ? "를" : "을"}`;
}

/** 은/는만 돌려준다(따옴표로 감싼 이름 뒤에 붙일 때: "'1호'는", "'초 추가'는") */
export function eunNeun(word: string): string {
  return finalSoundOf(word) === "none" ? "는" : "은";
}

/** 이/가만 돌려준다("월요일"이, "21시"가) */
export function iGa(word: string): string {
  return finalSoundOf(word) === "none" ? "가" : "이";
}

/** 으로/로만 돌려준다(받침이 없거나 ㄹ 받침이면 "로": "'케이크'로", "'딸기 롤'로", "'초코 맛'으로") */
export function euRo(word: string): string {
  return finalSoundOf(word) === "other" ? "으로" : "로";
}
