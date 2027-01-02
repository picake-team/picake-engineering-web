import { kstWallNow } from "@/apps/web-user/common/utils/kst-wall.util";
import {
  choicesText,
  openDaysText,
  refundRulesText,
  sizeChoices,
} from "@/apps/web-user/features/ai/utils/ai-text.util";
import { bullets, sections } from "@/apps/web-user/features/ai/utils/markdown.util";
import { RESERVATION_NOTICE } from "@/apps/web-user/features/product/constants/reservation-notice.constant";
import {
  CustomOptionType,
  type Product,
} from "@/apps/web-user/features/product/types/product.type";
import {
  formatBookingPickup,
  type Booking,
  type BookingIssue,
  type BookingLink,
} from "@/apps/web-user/features/product/utils/booking-link.util";
import { getVisibleCustomOptions } from "@/apps/web-user/features/product/utils/custom-option.util";
import {
  QUOTE_DEFAULT_DISTANCE,
  QUOTE_LIMITS,
  QUOTE_SIZE_OPTIONS,
} from "@/apps/web-user/features/quote/constants/quote.constant";
import { budgetText } from "@/apps/web-user/features/quote/utils/quote-budget.util";
import { quoteChoice, quoteSizeText } from "@/apps/web-user/features/quote/utils/quote-choice.util";
import {
  quoteAreaLabel,
  quotePickupLabel,
} from "@/apps/web-user/features/quote/utils/quote-label.util";
import type { QuoteLink } from "@/apps/web-user/features/quote/utils/quote-link.util";
import {
  formatPickupDate,
  fromYmd,
  toYmd,
} from "@/apps/web-user/features/quote/utils/quote-time.util";
import type { StoreBusinessCalendar } from "@/apps/web-user/features/store/types/store.type";
import { getEffectiveSeoulDayOpenMinuteRange } from "@/apps/web-user/features/store/utils/store-business-calendar.util";

/**
 * AI가 만든 주문 링크에 붙는 글: 링크, 채운 것, 손님에게 더 물어볼 것(다 채웠으면 대신 보내는 법).
 * 아직 아무것도 보내지 않았다는 말이 맨 앞이다 — AI가 "주문했어요"라고 잘못 전하지 않게
 */
function linkText(
  intro: string,
  url: string,
  filled: string,
  todo: string[],
  whenReady: string,
): string {
  return sections(
    intro,
    url,
    `## 채운 내용\n${filled || "- 없음"}`,
    todo.length
      ? `## 더 정할 것\n손님에게 물어보고 링크를 다시 만들거나, 손님이 링크에서 직접 골라요.\n${bullets(...todo)}`
      : whenReady,
  );
}

/** 그날 앞뒤로 가게가 여는 때(쉬는 날이면 하루 전에 받는 것을 권할 수 있게 사흘 전부터) */
function openDaysAround(calendar: StoreBusinessCalendar, ymd: string): string {
  const today = kstWallNow();
  const day = fromYmd(ymd);
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 3);
  return `그 무렵 픽업할 수 있는 때: ${openDaysText(calendar, from > today ? from : today)}`;
}

/** 이 가게에만 물을 때, 그날 가게가 쉬면 미리 알린다 */
export function closedDayNote(
  calendar: StoreBusinessCalendar | undefined,
  ymd: string | null | undefined,
): string | false {
  if (!calendar || !ymd || getEffectiveSeoulDayOpenMinuteRange(calendar, fromYmd(ymd)))
    return false;
  return `${formatPickupDate(ymd)}은 가게가 쉬는 날이에요. ${openDaysAround(calendar, ymd)}`;
}

const sizeNames = QUOTE_SIZE_OPTIONS.map((o) => `${o.label}(${o.people})`).join(", ");

/** AI가 준 값을 넣지 못한 까닭. 그 칸의 "더 정할 것" 대신 보인다 */
export interface QuoteLinkNotes {
  pickup?: string | false;
  area?: string | false;
  design?: string | false;
  /** 그대로 넣지 못했거나, 넣기는 했지만 알려 줄 것 */
  hours?: string | false;
  closedDay?: string | false;
  size?: string | false;
}

/** 견적 요청서 링크. 상품에서 연 요청이면 그 상품(크기·예산 칸이 상품마다 다르다) */
export function quoteLinkText(
  url: string,
  { init, tooSoon }: QuoteLink,
  notes: QuoteLinkNotes,
  product: Product | null,
  now: Date,
): string {
  const { pickupDate, photos = [], stores = [] } = init;
  const only = !!init.onlyDesignatedStores;
  const { productSizes, size, sizeDone, budgets, budget, budgetOptional } = quoteChoice(
    {
      size: null,
      productSizeId: null,
      sizeText: null,
      budgetMin: null,
      budgetMax: null,
      onlyDesignatedStores: only,
      stores,
      ...init,
    },
    product,
  );
  const where = quoteAreaLabel({
    onlyDesignatedStores: only,
    stores,
    // 같은 이름의 동네가 다른 시에도 있어 시·도부터 적는다
    area: init.area ? { ...init.area, name: init.area.fullName } : null,
    distance: init.distance ?? QUOTE_DEFAULT_DISTANCE,
  });
  const time = { hourFrom: init.hourFrom ?? null, hourTo: init.hourTo ?? null };
  const filled = bullets(
    pickupDate && `픽업: ${quotePickupLabel({ pickupDate, ...time }, now)}`,
    (only || init.area) && `물어볼 곳: ${where}`,
    photos.length && `참고 사진: ${photos.length}장`,
    init.description && `설명: ${init.description}`,
    size && sizeDone && `크기: ${quoteSizeText(size, product)}`,
    budget && `예산: ${budgetText(budget)}`,
    init.requestNote && `요청 사항: ${init.requestNote}`,
  );
  // 요청서의 단계 순서(quote-link.util firstEmptyStep과 같은 기준)
  const todo = [
    !pickupDate && (notes.pickup || "픽업 날짜"),
    tooSoon &&
      `픽업 시간 — 너무 가까워서 넣지 않았어요. 지금부터 ${QUOTE_LIMITS.MIN_LEAD_HOURS}시간 뒤부터 돼요`,
    !tooSoon && notes.hours,
    notes.closedDay,
    !only && !init.area && (notes.area || "받을 동네"),
    notes.design ||
      (!photos.length && !init.description && "원하는 디자인(search_designs로 고르거나 글로 설명)"),
    !sizeDone &&
      (notes.size ||
        (productSizes.length && product
          ? `크기: ${sizeChoices(product)}. 없는 크기도 적을 수 있어요`
          : `크기: ${sizeNames}`)),
    !budget && !budgetOptional && `예산: ${budgets.map(budgetText).join(", ")}`,
  ].filter((text): text is string => !!text);
  return linkText(
    '견적 요청서를 채운 링크예요. 아직 아무 가게에도 보내지 않았어요. 손님이 링크를 열어 내용을 확인하고 로그인한 뒤 "견적 요청 보내기"를 눌러야 전달돼요.',
    url,
    filled,
    todo,
    `## 대신 보내려면
손님이 위 내용을 보고 보내 달라고 하면 send_quote_request에 이 링크를 넣어 주세요(픽케이크 계정 연결이 필요해요). 보내면 요청을 받는 가게에 이름·휴대폰 번호가 전달돼요(견적·주문 상담용).`,
  );
}

function issueText(
  issue: BookingIssue,
  link: BookingLink,
  cake: Product,
  calendar: StoreBusinessCalendar | undefined,
): string {
  if (issue.field === "pickup") {
    const around = () =>
      calendar && link.pickup ? ` ${openDaysAround(calendar, link.pickup.slice(0, 10))}` : "";
    return {
      missing: "픽업 날짜와 시간",
      format: `픽업 시각 "${link.pickup}"을(를) 읽지 못했어요. 2027-01-10T14:00처럼 적어 주세요`,
      past: "픽업 시각이 이미 지났어요",
      closed: `픽업 날짜 — 그날은 가게가 쉬어요.${around()}`,
      hours: `픽업 시간 — 그 시각에는 받을 수 없어요.${around()}`,
      step: "픽업 시간 — 30분 단위로만 고를 수 있어요",
    }[issue.reason];
  }
  if (issue.field === "size") {
    const sizes = sizeChoices(cake);
    if (!sizes) return `이 케이크는 크기를 고르지 않아요("${link.size}"는 넣지 않았어요)`;
    return `크기${issue.reason === "unknown" ? `("${link.size}"는 없어요)` : ""}: ${sizes}`;
  }
  const { option, value, reason } = issue;
  if (!option) {
    const names = getVisibleCustomOptions(cake.customOptions).map((o) => o.name);
    return `"${value}"(이)라는 옵션은 없어요.${names.length ? ` 있는 옵션: ${names.join(", ")}` : ""}`;
  }
  return {
    missing: `꼭 고르는 옵션: ${choicesText(option)}`,
    unknown: `${choicesText(option)} — "${value}"는 없어요`,
    tooMany: `${choicesText(option)} — ${option.type === CustomOptionType.SINGLE_SELECT ? 1 : option.maxSelect}개까지만 고를 수 있어요`,
    tooLong: `${option.name} — ${option.maxLength}자까지만 적을 수 있어요`,
    photo: `${option.name} — 사진은 손님이 링크에서 직접 올려요`,
  }[reason];
}

/** "1월 10일(일) 14:00", 올해가 아니면 "2028년 1월 3일(월) 14:00" */
function pickupText(at: Date): string {
  const year = at.getFullYear() === kstWallNow().getFullYear() ? "" : `${at.getFullYear()}년 `;
  return `${year}${formatPickupDate(toYmd(at))} ${formatBookingPickup(at).slice(11)}`;
}

/** 예약 창의 "필수 동의 항목" 아래 글(ReservationContactAgreements)과 같은 내용 */
function bookingNotes(cake: Product): string {
  const rules = refundRulesText(cake.storeRefundCancellationPolicy).replace(/^/gm, "  ").trimEnd();
  return `## 예약 전에 알려 드릴 것
- 거래 당사자: ${RESERVATION_NOTICE.PARTY}
- 결제: 계좌이체로 해요. 가게가 예약을 확인하면 입금 정보를 알려 드려요.
- 가게의 환불·취소 규정: ${rules ? `\n${rules}` : "등록된 규정이 없어요."}
- ${RESERVATION_NOTICE.NO_SHOW}
- ${RESERVATION_NOTICE.CHANGE}
- 예약 연락을 위해 가입한 이름과 휴대폰 번호가 가게에 전달돼요.
- 원재료·소비기한 같은 상품 정보는 위 링크의 상품 화면에 있어요.`;
}

/** 예약 링크 */
export function bookingLinkText(
  url: string,
  link: BookingLink,
  booking: Booking,
  cake: Product,
  calendar: StoreBusinessCalendar | undefined,
): string {
  const { pickupAt, item, issues, totalPrice } = booking;
  const picked = getVisibleCustomOptions(cake.customOptions).flatMap((option) => {
    const selection = item.selections[option.id];
    const labels = option.choices?.filter((c) => selection?.choiceIds?.includes(c.id));
    const value = labels?.map((c) => c.label).join(", ") || selection?.text;
    return value ? [`${option.name}: ${value}`] : [];
  });
  // 크기나 꼭 고르는 옵션이 비었으면 값이 더 붙을 수 있다
  const isPriceFinal = issues.every((i) => i.field === "pickup");
  const filled = bullets(
    `케이크: ${cake.name} (${cake.storeName})`,
    pickupAt && `픽업: ${pickupText(pickupAt)}`,
    item.sizeName && `크기: ${item.sizeName}`,
    ...picked,
    `수량: ${item.quantity}개`,
    item.requestMessage && `요청 사항: ${item.requestMessage}`,
    `금액: ${totalPrice.toLocaleString()}원${isPriceFinal ? "" : "부터(고르는 것에 따라 더해질 수 있어요)"}`,
  );
  return linkText(
    '예약 내용을 채운 링크예요. 아직 예약되지 않았어요. 손님이 링크를 열어 내용을 확인하고 로그인한 뒤 "예약신청"을 눌러야 가게에 전달돼요. 돈은 가게가 예약을 확인한 뒤 가게 계좌로 보내요.',
    url,
    filled,
    issues.map((issue) => issueText(issue, link, cake, calendar)),
    sections(
      bookingNotes(cake),
      `## 대신 보내려면
손님이 채운 내용과 "예약 전에 알려 드릴 것"을 모두 보고 예약해 달라고 하면 book_cake에 이 링크와 금액(${totalPrice})을 넣어 주세요(픽케이크 계정 연결이 필요해요).`,
    ),
  );
}
