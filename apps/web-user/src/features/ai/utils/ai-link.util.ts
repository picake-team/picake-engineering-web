import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { toAbsoluteUrl } from "@/apps/web-user/common/utils/metadata.util";
import { designDetailHref } from "@/apps/web-user/features/design/utils/design.util";

/** 퍼센트로 바뀐 한글(한 글자가 %EA%B0%80처럼 아홉 자) */
const ENCODED_HANGUL = /(?:%E[A-D]%[89AB][0-9A-F]%[89AB][0-9A-F])+/g;

/**
 * 한글만 글자 그대로 둔 주소. AI가 답에 옮겨 적을 때 틀리지 않고 짧게(500자 설명이 4,500자가 된다).
 * 띄어쓰기·&·괄호처럼 주소를 끊는 글자는 퍼센트 그대로다
 */
export function readableUrl(url: string): string {
  return url.replace(ENCODED_HANGUL, (encoded) => {
    const text = decodeURIComponent(encoded);
    return /^[가-힣]+$/.test(text) ? text : encoded;
  });
}

/** AI가 손님에게 주는 주소들. source는 어느 AI인지(utm_source) */
export function aiLinks(source: string) {
  const from = `utm_source=${source}`;
  return {
    source,
    cake: (id: string) => toAbsoluteUrl(`${PATHS.PRODUCT.DETAIL(id)}?entry_point=ai&${from}`),
    shop: (id: string) => toAbsoluteUrl(`${PATHS.STORE.DETAIL(id)}?${from}`),
    design: (id: string) => toAbsoluteUrl(`${designDetailHref(id)}?${from}`),
  };
}

export type AiLinks = ReturnType<typeof aiLinks>;
