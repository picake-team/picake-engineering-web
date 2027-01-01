/**
 * 글에 적힌 사이즈 읽기: "환갑 떡케이크 3호+1호 2단" → 2단(아래 3호 + 위 1호).
 * 적힌 것만 쓰고 짐작하지 않는다. 서버의 detectSizeHint(naver-product-suggestion.util)와 같은 규칙이라 고치면 같이 고친다
 * (네이버에서 가져올 때는 서버가, 스마트스토어 파일은 이 화면이 읽는다).
 */
import { CakeSizeDisplayName } from "@/apps/web-seller/features/product/types/product.dto";
import type { NaverSizeHintDto } from "@/apps/web-seller/features/product/types/product-naver.dto";

const SIZE_PATTERNS: [CakeSizeDisplayName, RegExp][] = [
  [CakeSizeDisplayName.DOSIRAK, /도시락/],
  [CakeSizeDisplayName.MINI, /미니/],
  [CakeSizeDisplayName.SIZE_1, /(^|[^0-9])1\s*호/],
  [CakeSizeDisplayName.SIZE_2, /(^|[^0-9])2\s*호/],
  [CakeSizeDisplayName.SIZE_3, /(^|[^0-9])3\s*호/],
];
const TIERS = /([2-5])\s*단/;
/** 쌓은 호수들: "3호+1호", "3호 + 2호 + 1호" */
const STACK = /[1-9]\s*호(?:\s*\+\s*[1-9]\s*호)+/;

/** 사이즈가 하나만 적혀 있을 때 그 사이즈(둘 이상이면 알 수 없다) */
export function readSizeName(text: string): CakeSizeDisplayName | null {
  const found = SIZE_PATTERNS.filter(([, pattern]) => pattern.test(text));
  return found.length === 1 ? found[0][0] : null;
}

export function readSizeHint(text: string): NaverSizeHintDto | null {
  const tier = text.match(TIERS)?.[1];
  const tierText = tier ? `${tier}단` : null;
  const stack = text.match(STACK)?.[0].match(/[1-9]/g);
  // 세 개 이상 쌓은 것은 2단으로 볼 수 없다
  if (stack?.length === 2) {
    const [small, large] = stack.map(Number).sort((a, b) => a - b);
    const displayName = readSizeName(`${large}호`);
    return {
      displayName,
      topDisplayName: displayName && (!tier || tier === "2") ? readSizeName(`${small}호`) : null,
      description: [stack.map((n) => `${n}호`).join("+"), tierText].filter(Boolean).join(" "),
    };
  }
  const displayName = readSizeName(text);
  return displayName || tierText
    ? { displayName, topDisplayName: null, description: tierText }
    : null;
}
