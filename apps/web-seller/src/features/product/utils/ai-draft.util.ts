import { cutText } from "@/apps/web-seller/common/utils/cut-text.util";
import type { ProductDescriptionDraftRequestDto } from "@/apps/web-seller/features/product/types/product-naver.dto";

/**
 * AI 초안 요청 칸 길이 한도 — 서버 product-naver.constants `PRODUCT_AI_DRAFT_LIMITS`와 같다.
 * 칸의 maxLength는 타이핑만 막고, 네이버에서 가져온 설명·예약 안내나 옵션 요약은 넘을 수 있다.
 */
export const AI_DRAFT_INPUT_LIMITS = {
  NAME: 100,
  SOURCE: 4000,
  FACTS: 2000,
  OPTIONS: 1000,
} as const;

/**
 * 보낼 요청을 만든다. 한도를 넘는 글은 앞에서부터 잘라 보낸다 — 전에는 그대로 보내 서버가 400으로 막았고,
 * 영어 검사 메시지라 "일시적인 오류"로만 보여 다시 눌러도 계속 실패했다(12-22 검토).
 */
export function buildDescriptionDraftRequest(input: {
  productName: string;
  source: string;
  facts: string;
  optionSummary: string;
}): ProductDescriptionDraftRequestDto {
  const cut = (text: string, max: number) => cutText(text.trim(), max).trim();
  return {
    productName: cut(input.productName, AI_DRAFT_INPUT_LIMITS.NAME),
    sourceText: cut(input.source, AI_DRAFT_INPUT_LIMITS.SOURCE) || undefined,
    sellerFacts: cut(input.facts, AI_DRAFT_INPUT_LIMITS.FACTS) || undefined,
    optionSummary: cut(input.optionSummary, AI_DRAFT_INPUT_LIMITS.OPTIONS) || undefined,
  };
}

/** AI가 판매자 확인을 부탁할 때 쓰는 표시 (서버와 같음) */
export const SELLER_CHECK_MARK = "[판매자 확인 필요]";

/**
 * 표시 찾기: "[판매자 확인 필요]"와 "[판매자 확인 필요: 소비기한]" 둘 다 잡는다.
 * 상세정보에 하나라도 남아 있으면 저장을 막는다.
 */
const PATTERN_SOURCE = "\\[\\s*판매자\\s*확인\\s*필요[^\\]]*\\]";

export const hasSellerCheckMark = (text: string | null | undefined) =>
  !!text && new RegExp(PATTERN_SOURCE).test(text);

/** 강조 표시용: 글을 표시 부분과 나머지로 나눈다 */
export function splitBySellerCheckMark(text: string): { text: string; isMark: boolean }[] {
  const parts: { text: string; isMark: boolean }[] = [];
  const re = new RegExp(PATTERN_SOURCE, "g");
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) parts.push({ text: text.slice(last, m.index), isMark: false });
    parts.push({ text: m[0], isMark: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), isMark: false });
  return parts;
}
