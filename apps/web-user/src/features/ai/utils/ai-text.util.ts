import { formatStoreArea } from "@/apps/web-user/common/utils/address.util";
import { calculateDistance, formatDistance } from "@/apps/web-user/common/utils/distance.util";
import { toAbsoluteUrl, toMetaDescription } from "@/apps/web-user/common/utils/metadata.util";
import type { AiLinks } from "@/apps/web-user/features/ai/utils/ai-link.util";
import {
  bullets,
  joinText,
  sections,
  shopText,
} from "@/apps/web-user/features/ai/utils/markdown.util";
import type { Design } from "@/apps/web-user/features/design/types/design.type";
import { designCaption, designImageSrc } from "@/apps/web-user/features/design/utils/design.util";
import {
  CustomOptionType,
  SalesStatus,
  VisibleStatus,
  type CakeSizeOption,
  type CustomOption,
  type Product,
} from "@/apps/web-user/features/product/types/product.type";
import { sizeNote, sizeOptionLabel } from "@/apps/web-user/features/product/utils/cake-size.util";
import {
  calculateItemPrice,
  choicePriceLabel,
  getVisibleCustomOptions,
} from "@/apps/web-user/features/product/utils/custom-option.util";
import { formatProductPrice } from "@/apps/web-user/features/product/utils/product-price.util";
import { fromYmd, toYmd } from "@/apps/web-user/features/quote/utils/quote-time.util";
import {
  formatRefundRulePeriodLabel,
  refundPolicyText,
  visibleRefundRules,
  type RefundCancellationPolicy,
  type StoreBusinessCalendar,
  type StoreInfo,
} from "@/apps/web-user/features/store/types/store.type";
import { getEffectiveSeoulDayOpenMinuteRange } from "@/apps/web-user/features/store/utils/store-business-calendar.util";

/**
 * AI에게 주는 상품·가게·디자인 글(짧은 마크다운). 값은 화면에 보이는 것만 쓴다 —
 * 전화·카톡·인스타와 상품 고시의 사업장 주소·고객센터 번호는 넣지 않고 "가게 화면의 문의 버튼"으로 안내한다.
 * 가게가 쓴 글(소개·설명·규정)은 표시로 싼다(shopText). 답 하나는 24,000자를 넘지 않는다(카카오 PlayMCP 기준)
 */

const LIST_DESCRIPTION_MAX = 80;
const DETAIL_DESCRIPTION_MAX = 800;
const DETAIL_PHOTOS = 3;
const OPEN_DAYS = 14;
/** 픽업 시각은 30분마다 고르고, 닫는 시각은 고를 수 없다(예약 창과 같다) */
const PICKUP_STEP_MIN = 30;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
/** 월요일 하나(요일별 시간을 달력 규칙 그대로 꺼낼 때 쓰는 아무 주) */
const SOME_MONDAY = new Date(2027, 0, 4);

interface Coords {
  latitude: number;
  longitude: number;
}

export const isQuoteCake = (cake: Pick<Product, "orderMethod">) => cake.orderMethod === "QUOTE";

const visibleSizes = (cake: Product) =>
  cake.cakeSizeOptions.filter((s) => s.visible === VisibleStatus.ENABLE);

/** 그 크기의 값. 더할 금액("+20,000원")으로 주면 AI가 다른 상품 값과 섞어 말해서 더한 값을 준다 */
function sizePriceText(cake: Product, size: CakeSizeOption): string | false {
  const price = calculateItemPrice({ basePrice: cake.salePrice, sizePrice: size.price });
  return cake.salePrice > 0 && `${price.toLocaleString()}원${isQuoteCake(cake) ? "부터" : ""}`;
}

/** "1호 70,000원, 2호 90,000원" */
export const sizeChoices = (cake: Product) =>
  visibleSizes(cake)
    .map((s) => [sizeOptionLabel(s), sizePriceText(cake, s)].filter(Boolean).join(" "))
    .join(", ");

/** "맛(초코, 바닐라)" — 고를 수 있게 값까지 */
export function choicesText(option: CustomOption): string {
  const choices = option.choices?.map((c) => c.label).join(", ");
  return choices ? `${option.name}(${choices})` : option.name;
}

/**
 * 상품 화면의 보이지 않는 안내(OrderingNote). 크기·옵션은 화면에서 탭을 눌러야 보여서,
 * 화면을 글로만 읽는 AI는 여기서 처음 안다
 */
export function howToOrder(cake: Product): string {
  if (isQuoteCake(cake)) {
    return "견적 받기 상품이에요. 픽업 날짜·크기·예산을 적어 보내면 가게가 금액을 알려 줘요. 케이크는 가게에 가서 받아요.";
  }
  const sizes = sizeChoices(cake);
  const required = getVisibleCustomOptions(cake.customOptions).filter((o) => o.required);
  return [
    "바로 예약 상품이에요. 픽업 날짜와 시간·크기·옵션을 골라 신청하면 가게가 확인해요.",
    sizes && `크기: ${sizes}.`,
    required.length && `꼭 고를 옵션: ${required.map(choicesText).join(", ")}.`,
    "케이크는 가게에 가서 받아요.",
  ]
    .filter(Boolean)
    .join(" ");
}

const reviewText = (item: { averageRating: number; totalReviewCount: number }) =>
  item.totalReviewCount > 0 && `후기 ${item.totalReviewCount}개 ★${item.averageRating.toFixed(1)}`;

const awayText = (from: Partial<Coords> | undefined, to: Coords) =>
  from?.latitude !== undefined &&
  from.longitude !== undefined &&
  `약 ${formatDistance(calculateDistance(from.latitude, from.longitude, to.latitude, to.longitude))}`;

/** 상품 목록 한 칸. near를 주면 거기서 얼마나 먼지 */
export function cakeItemText(cake: Product, links: AiLinks, near?: Partial<Coords>): string {
  const sizes = visibleSizes(cake).map(sizeOptionLabel).join(", ");
  const shop = `${cake.storeName} (${formatStoreArea(cake.pickupRoadAddress || cake.pickupAddress)})`;
  const at = { latitude: cake.pickupLatitude, longitude: cake.pickupLongitude };
  return `### ${cake.name}\n${bullets(
    joinText(shop, awayText(near, at)),
    joinText(
      formatProductPrice(cake),
      sizes && `크기 ${sizes}`,
      isQuoteCake(cake) ? "견적 받기 상품" : "바로 예약 상품",
      reviewText(cake),
    ),
    `cake_id: ${cake.id}`,
    links.cake(cake.id),
    cake.images[0] && `사진: ${cake.images[0]}`,
  )}`;
}

function optionText(option: CustomOption, sizes: Product["cakeSizeOptions"]): string {
  const rule = {
    [CustomOptionType.SINGLE_SELECT]: "하나 고르기",
    [CustomOptionType.MULTI_SELECT]: option.maxSelect
      ? `${option.maxSelect}개까지 고르기`
      : "여러 개 고르기",
    [CustomOptionType.TEXT]: option.maxLength ? `글 ${option.maxLength}자까지` : "글 적기",
    [CustomOptionType.IMAGE]: "사진 올리기(링크를 연 뒤 손님이 직접)",
  }[option.type];
  const choices = (option.choices ?? []).map((c) => {
    const price = choicePriceLabel(c, null, sizes);
    return `${c.label}${price ? ` (${price})` : ""} [${c.id}]`;
  });
  const head = `${option.name} [${option.id}] — ${option.required ? "꼭 고름" : "선택"}, ${rule}`;
  return choices.length ? `${head}: ${choices.join(", ")}` : head;
}

/** 사장님이 직접 적은 글이 있으면 그 글이 규정이고, 없으면 날짜마다 정한 줄 */
export function refundRulesText(policy: RefundCancellationPolicy | undefined): string {
  const rules = visibleRefundRules(policy).map(
    (r) =>
      `${formatRefundRulePeriodLabel(r.daysBeforePickup)}: ${shopText(r.refundDescription.trim())}`,
  );
  return bullets(shopText(refundPolicyText(policy))) || bullets(...rules);
}

function refundText(policy: RefundCancellationPolicy | undefined): string {
  const rules = refundRulesText(policy);
  return rules && `## 입금한 뒤 취소·환불 (가게 규정)\n${rules}`;
}

/** 상품 하나: 가격·크기·옵션(번호까지)·설명·규정과 주문하는 법 */
export function cakeDetailText(cake: Product, links: AiLinks): string {
  const isQuote = isQuoteCake(cake);
  const sizes = visibleSizes(cake);
  const options = getVisibleCustomOptions(cake.customOptions);
  const description = toMetaDescription(cake.detailDescription, "", DETAIL_DESCRIPTION_MAX);
  const guide = toMetaDescription(cake.storeProductGuide ?? "", "", DETAIL_DESCRIPTION_MAX);
  const price = formatProductPrice(cake);
  const sizeTexts = sizes.map((s) =>
    joinText(
      `${sizeOptionLabel(s)} [${s.id}]`,
      s.lengthCm > 0 && `지름 ${s.lengthCm}cm`,
      sizeNote(s),
      sizePriceText(cake, s),
    ),
  );
  return sections(
    `# ${cake.name}\n${bullets(
      `가게: ${cake.storeName} (${cake.pickupRoadAddress || cake.pickupAddress}), shop_id: ${cake.storeId}`,
      `가격: ${price}${isQuote ? " — 시작 가격이에요. 정확한 값은 가게가 디자인을 보고 알려 줘요" : ""}`,
      reviewText(cake),
      cake.salesStatus !== SalesStatus.ENABLE && "지금은 판매를 멈춘 상품이라 주문할 수 없어요",
      `cake_id: ${cake.id}`,
      `상품 화면: ${links.cake(cake.id)}`,
    )}`,
    sizes.length && `## 크기\n${bullets(...sizeTexts)}`,
    options.length && `## 옵션\n${bullets(...options.map((o) => optionText(o, sizes)))}`,
    description && `## 가게가 쓴 설명\n${shopText(description)}`,
    guide && `## 가게의 주문 안내\n${shopText(guide)}`,
    refundText(cake.storeRefundCancellationPolicy),
    cake.images.length && `## 사진\n${bullets(...cake.images.slice(0, DETAIL_PHOTOS))}`,
    isQuote
      ? "## 주문하는 법\n견적 받기 상품이에요. 픽업 날짜·크기·예산을 정하면 create_quote_request_link로 이 가게에 물어보는 링크를 만들어요."
      : "## 주문하는 법\n바로 예약 상품이에요. 픽업 날짜와 시간, 크기, 꼭 고르는 옵션을 정하면 create_booking_link로 예약 링크를 만들어요([ ] 안이 번호).",
  );
}

/** 가게 목록 한 칸 */
export function shopItemText(shop: StoreInfo, links: AiLinks, near?: Partial<Coords>): string {
  const intro = toMetaDescription(shop.description, "", LIST_DESCRIPTION_MAX);
  return `### ${shop.name}\n${bullets(
    joinText(shop.roadAddress || shop.address, awayText(near, shop)),
    joinText(
      shop.minProductPrice !== null && `${shop.minProductPrice.toLocaleString()}원부터`,
      reviewText(shop),
    ),
    intro && `가게 소개: ${shopText(intro)}`,
    `shop_id: ${shop.id}`,
    links.shop(shop.id),
  )}`;
}

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** 그날 고를 수 있는 첫 시각~마지막 시각. 여는 시간이 14:00~18:30이면 "14:00~18:00" */
function hoursOn(calendar: StoreBusinessCalendar, day: Date): string {
  const range = getEffectiveSeoulDayOpenMinuteRange(calendar, day);
  return range ? `${clock(range.openMin)}~${clock(range.closeMin - PICKUP_STEP_MIN)}` : "쉼";
}

/** from부터 이어지는 날들 */
const daysFrom = (from: Date, count: number) =>
  Array.from(
    { length: count },
    (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i),
  );

const dayName = (day: Date) => `${day.getMonth() + 1}/${day.getDate()}(${WEEKDAYS[day.getDay()]})`;

/** 날마다의 시간. 이어지는 날의 시간이 같으면 묶는다: "월~금 14:00~18:00, 토 쉼" */
function hoursByDay(
  calendar: StoreBusinessCalendar,
  days: Date[],
  name: (day: Date) => string,
): string {
  const runs: { first: Date; last: Date; hours: string }[] = [];
  for (const day of days) {
    const hours = hoursOn(calendar, day);
    const run = runs[runs.length - 1];
    const isNext = run && toYmd(daysFrom(run.last, 2)[1]) === toYmd(day);
    if (isNext && run.hours === hours) run.last = day;
    else runs.push({ first: day, last: day, hours });
  }
  return runs
    .map(({ first, last, hours }) => {
      const range = first === last ? name(first) : `${name(first)}~${name(last)}`;
      return `${range} ${hours}`;
    })
    .join(", ");
}

/** from부터 2주를 날짜로: "1/2(토)~1/3(일) 14:00~18:00, 1/4(월) 쉼, …" */
export const openDaysText = (calendar: StoreBusinessCalendar, from: Date) =>
  hoursByDay(calendar, daysFrom(from, OPEN_DAYS), dayName);

/**
 * 픽업할 수 있는 때를 요일로: "매일 14:00~18:00", "월~금 10:00~19:30, 토~일 쉼. 다만 1/7(목) 10:00~11:30, 2/1(월)~2/14(일) 쉼".
 * 가게를 소개할 때는 날짜로 죽 적지 않는다 — "1/2~1/15"라고 적었더니 AI가 그 뒤는 안 되는 줄 알았다(2027-01-02 시험)
 */
export function openHoursText(calendar: StoreBusinessCalendar, today: Date): string {
  const everyWeek = { ...calendar, dayOverrides: [] };
  const week = hoursByDay(everyWeek, daysFrom(SOME_MONDAY, 7), (day) => WEEKDAYS[day.getDay()]);
  const specialDays = calendar.dayOverrides
    .map((o) => o.date)
    .filter((date) => date >= toYmd(today))
    .sort()
    .map(fromYmd);
  const special = hoursByDay(calendar, specialDays, dayName);
  return `${week.replace("월~일", "매일")}${special && `. 다만 ${special}`}`;
}

/** 가게 화면의 보이지 않는 안내(OrderingNote). 화면에서는 예약 창을 열어야 여는 때가 보인다 */
export function howToOrderFromShop(shop: StoreInfo, today: Date): string {
  const open = shop.businessCalendar && openHoursText(shop.businessCalendar, today);
  return `상품을 골라 바로 예약하거나, 원하는 디자인으로 이 가게에 견적을 물어봐요. ${open ? `픽업할 수 있는 때: ${open}. ` : ""}케이크는 가게에 가서 받아요.`;
}

/** 가게 하나: 여는 때·규정과 파는 케이크 */
export function shopDetailText(
  shop: StoreInfo,
  cakes: Product[],
  links: AiLinks,
  today: Date,
): string {
  const intro = toMetaDescription(shop.description, "", DETAIL_DESCRIPTION_MAX);
  return sections(
    `# ${shop.name}\n${bullets(
      `주소: ${shop.roadAddress || shop.address}`,
      reviewText(shop),
      shop.acceptsReservations === false && "지금은 주문을 받지 않는 가게예요",
      `shop_id: ${shop.id}`,
      `가게 화면: ${links.shop(shop.id)} (가게에 문의하려면 이 화면의 "문의" 버튼)`,
    )}`,
    intro && `## 가게가 쓴 소개\n${shopText(intro)}`,
    shop.businessCalendar && `## 픽업할 수 있는 때\n${openHoursText(shop.businessCalendar, today)}`,
    refundText(shop.refundCancellationPolicy),
    cakes.length && sections("## 케이크", ...cakes.map((c) => cakeItemText(c, links))),
    "## 주문하는 법\n상품마다 주문하는 법은 get_cake_details에 있어요. 원하는 디자인이 따로 있으면 create_quote_request_link에 shop_id를 넣어 이 가게에 견적을 물어볼 수 있어요.",
  );
}

/** 디자인 모음 한 칸 */
export function designItemText(design: Design, links: AiLinks): string {
  const { shape, color, decoration, lettering } = design.parts;
  return `### ${design.name}\n${bullets(
    designCaption(design),
    joinText(
      `모양 ${shape}`,
      `색 ${color}`,
      decoration && `장식 ${decoration}`,
      lettering && `글자 ${lettering}`,
    ),
    `design_id: ${design.id}`,
    links.design(design.id),
    `사진: ${toAbsoluteUrl(designImageSrc(design.image.file))}`,
  )}`;
}
