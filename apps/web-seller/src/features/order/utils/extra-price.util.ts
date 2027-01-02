/**
 * 예약을 확인하며 사장님이 더하는 금액(상담하며 정한 꽃·도안 추가 등, 2027-01-02).
 * 확인한 뒤에는 고칠 수 없어, 하나만 적은 채로 넘어가지 않게 금액과 내용은 늘 함께 받는다.
 * 한도는 서버(backend ORDER_EXTRA_PRICE_LIMITS)와 같다.
 */
import { formatWon } from "@/apps/web-seller/common/utils/won.util";

export const EXTRA_PRICE_LIMITS = {
  PRICE_MAX: 1_000_000,
  REASON_MAX: 50,
} as const;

export interface ExtraPriceInput {
  price: number;
  reason: string;
}

export const NO_EXTRA_PRICE: ExtraPriceInput = { price: 0, reason: "" };

/** 친 글자에서 숫자만. 한도를 넘긴 것은 알려 줄 수 있게 그대로 받고, 8자리보다 긴 것만 자른다(잘라도 한도를 넘는다) */
export function parseExtraPrice(raw: string): number {
  return Number(raw.replace(/[^0-9]/g, "").slice(0, 8)) || 0;
}

/** none: 더하지 않음, ready: 더할 수 있음, 나머지는 고쳐야 예약을 확인할 수 있음 */
export type ExtraPriceState = "none" | "ready" | "too-big" | "no-price" | "no-reason";

export function extraPriceState({ price, reason }: ExtraPriceInput): ExtraPriceState {
  const hasReason = Boolean(reason.trim());
  if (price > EXTRA_PRICE_LIMITS.PRICE_MAX) return "too-big";
  if (price > 0) return hasReason ? "ready" : "no-reason";
  return hasReason ? "no-price" : "none";
}

export const EXTRA_PRICE_TODO: Record<Exclude<ExtraPriceState, "none" | "ready">, string> = {
  "too-big": `${formatWon(EXTRA_PRICE_LIMITS.PRICE_MAX)}까지 더할 수 있어요`,
  "no-price": "추가 금액을 적어 주세요",
  "no-reason": "추가 내용을 적어 주세요",
};
