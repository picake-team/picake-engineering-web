import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { cutText } from "@/apps/web-user/common/utils/cut-text.util";
import { kstWallNow } from "@/apps/web-user/common/utils/kst-wall.util";
import type { OrderItem } from "@/apps/web-user/features/product/components/sections/reservation-bottom-sheet/types";
import {
  CustomOptionType,
  VisibleStatus,
  type CakeSizeOption,
  type CustomOption,
  type Product,
} from "@/apps/web-user/features/product/types/product.type";
import { sizeOptionLabel } from "@/apps/web-user/features/product/utils/cake-size.util";
import { findNamed } from "@/apps/web-user/features/product/utils/find-named.util";
import {
  calculateItemPrice,
  calculateOptionsPrice,
  getVisibleCustomOptions,
  hasSelectionValue,
  type OptionSelection,
  type OptionSelections,
} from "@/apps/web-user/features/product/utils/custom-option.util";
import type { ReservationDraft } from "@/apps/web-user/features/product/utils/reservation-draft.util";
import type { StoreBusinessCalendar } from "@/apps/web-user/features/store/types/store.type";
import { getEffectiveSeoulDayOpenMinuteRange } from "@/apps/web-user/features/store/utils/store-business-calendar.util";

/**
 * 예약 창을 채워 여는 상품 주소(/product/<번호>?pickup=…&size=…&opt.<옵션>=…).
 * - 챗GPT·클로드 같은 AI가 손님과 정한 내용을 채워 준다(기획 I-110). 형식은 /llms.txt와 MCP(/mcp)가 알려 준다
 * - 로그인이 튕긴 앱 안 브라우저(ChatGPT 아이폰)에서 Safari로 옮겨 이어 쓸 때도 쓴다
 *
 * 누구나 꾸밀 수 있는 주소라 화면이 새로 받은 상품·영업시간으로 다시 본다. 예약신청과 동의는 늘 손님이 누른다.
 * 사이즈·옵션은 번호(id)나 화면에 보이는 이름 어느 쪽이든 받고, 뒤에 붙은 설명은 빼도 된다(findNamed).
 */
export interface BookingLink {
  /** 한국 시각 "2027-01-10T14:00" */
  pickup: string | null;
  size: string | null;
  /** [옵션, 고른 값(여러 개는 쉼표) 또는 적은 글] */
  options: [string, string][];
  quantity: number;
  /** 요청사항 */
  note: string;
}

const OPTION_PREFIX = "opt.";
/** 예약 창의 요청사항 칸과 같다 */
const NOTE_MAX = 200;
/** 서버가 받는 한 항목의 최대 수량 */
const QUANTITY_MAX = 999;
/** 시각은 30분마다 고른다(예약 창의 시각 고르기와 같다) */
const PICKUP_STEP_MIN = 30;

export type BookingIssue =
  | { field: "pickup"; reason: "missing" | "format" | "past" | "closed" | "hours" | "step" }
  | { field: "size"; reason: "missing" | "unknown" }
  | {
      field: "option";
      reason: "missing" | "unknown" | "tooMany" | "tooLong" | "photo";
      /** 주소에 적힌 옵션이 이 상품에 없으면 비어 있다 */
      option?: CustomOption;
      value?: string;
    };

export interface Booking {
  /** 한국 시계로 맞춘 Date(예약 창과 같다). 고를 수 없는 때면 null */
  pickupAt: Date | null;
  item: OrderItem;
  /** 수량까지 곱한 금액 */
  totalPrice: number;
  /** 비었거나 고를 수 없는 것. 하나도 없으면 바로 예약 확인 화면 */
  issues: BookingIssue[];
}

/** 예약 내용이 담긴 주소면 읽는다. 아니면 null(보통 상품 화면) */
export function readBookingLink(params: URLSearchParams): BookingLink | null {
  const options = [...params]
    .filter(([key]) => key.startsWith(OPTION_PREFIX))
    .map(([key, value]): [string, string] => [key.slice(OPTION_PREFIX.length), value.trim()]);
  const [pickup, size] = [params.get("pickup")?.trim(), params.get("size")?.trim()];
  if (!pickup && !size && !options.length && !params.has("quantity") && !params.has("note"))
    return null;
  const quantity = Number(params.get("quantity"));
  return {
    pickup: pickup || null,
    size: size || null,
    options,
    quantity:
      Number.isInteger(quantity) && quantity >= 1 && quantity <= QUANTITY_MAX ? quantity : 1,
    note: cutText(params.get("note")?.trim() ?? "", NOTE_MAX),
  };
}

/** 채운 예약 주소. extra는 어디서 왔는지(entry_point·utm) */
export function buildBookingHref(
  productId: string,
  booking: Partial<BookingLink>,
  extra: Record<string, string> = {},
): string {
  const { pickup, size, options = [], quantity = 1, note } = booking;
  const params = new URLSearchParams(extra);
  if (pickup) params.set("pickup", pickup);
  if (size) params.set("size", size);
  for (const [key, value] of options) if (value) params.append(`${OPTION_PREFIX}${key}`, value);
  if (quantity > 1) params.set("quantity", String(quantity));
  if (note) params.set("note", note);
  return `${PATHS.PRODUCT.DETAIL(productId)}?${params}`;
}

/** 예약 내용을 빼고 어디서 왔는지(entry_point·from·utm)만 남긴 주소의 ? 뒤 */
export function withoutBooking(params: URLSearchParams): string {
  const rest = new URLSearchParams(
    [...params].filter(
      ([key]) =>
        !["pickup", "size", "quantity", "note"].includes(key) && !key.startsWith(OPTION_PREFIX),
    ),
  );
  return rest.size ? `?${rest}` : "";
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 예약 창의 픽업 일시(한국 시계로 맞춘 Date) → "2027-01-10T14:00" */
export function formatBookingPickup(at: Date): string {
  const date = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
  return `${date}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

type PickupIssue = Extract<BookingIssue, { field: "pickup" }>["reason"];

/** 가게가 여는 날·시간 안이고 아직 지나지 않은 때만. 영업시간을 모르면(불러오지 못함) 서버가 예약할 때 본다 */
function resolvePickup(
  pickup: string | null,
  calendar: StoreBusinessCalendar | undefined,
  now: Date,
): Date | PickupIssue {
  if (!pickup) return "missing";
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(pickup);
  if (!match) return "format";
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const at = new Date(year, month - 1, day, hour, minute);
  // 2월 30일·25시처럼 없는 때
  if (formatBookingPickup(at) !== pickup.slice(0, 16).replace(" ", "T")) return "format";
  if (at <= now) return "past";
  const range = calendar && getEffectiveSeoulDayOpenMinuteRange(calendar, at);
  if (range === null) return "closed";
  const minutes = hour * 60 + minute;
  if (range && (minutes < range.openMin || minutes >= range.closeMin)) return "hours";
  return minute % PICKUP_STEP_MIN ? "step" : at;
}

/** values: 같은 옵션을 두 번 적을 수도 있다(토핑=딸기, 토핑=블루베리) */
function readSelection(option: CustomOption, values: string[]): OptionSelection | BookingIssue {
  const value = values.join(", ");
  const issue = (reason: "unknown" | "tooMany" | "tooLong" | "photo"): BookingIssue => ({
    field: "option",
    reason,
    option,
    value,
  });
  if (option.type === CustomOptionType.IMAGE) return issue("photo");
  if (option.type === CustomOptionType.TEXT)
    return option.maxLength && value.length > option.maxLength ? issue("tooLong") : { text: value };
  const find = (v: string) => findNamed(option.choices ?? [], v, (c) => c.label);
  // 이름에 쉼표가 든 값도 있어("초코, 바닐라") 통째로 먼저 본다
  const choices = values.flatMap((v) => {
    const whole = find(v);
    return whole ? [whole] : v.split(",").map((part) => find(part.trim()));
  });
  const choiceIds = [...new Set(choices.flatMap((c) => (c ? [c.id] : [])))];
  if (choices.some((c) => !c)) return issue("unknown");
  const max = option.type === CustomOptionType.SINGLE_SELECT ? 1 : option.maxSelect;
  return max && choiceIds.length > max ? issue("tooMany") : { choiceIds };
}

/** 예약 창의 상품 한 줄. 이름·가격은 화면 표시용이고 서버가 번호로 다시 계산한다 */
export function buildOrderItem(params: {
  size: CakeSizeOption | undefined;
  options: CustomOption[];
  selections: OptionSelections;
  requestMessage: string;
  quantity: number;
}): OrderItem {
  const { size, options, selections, requestMessage, quantity } = params;
  return {
    sizeId: size?.id ?? "",
    sizeName: size ? sizeOptionLabel(size) : "",
    sizePrice: size?.price ?? 0,
    selections,
    optionsPrice: calculateOptionsPrice(options, selections, size?.id),
    requestMessage,
    quantity,
  };
}

/** 주소의 예약 내용을 지금 상품·영업시간에 맞춰 본다. 틀린 값은 그 칸만 비운다(손님이 고른다) */
export function resolveBooking(
  link: BookingLink,
  product: Pick<Product, "salePrice" | "cakeSizeOptions" | "customOptions">,
  calendar: StoreBusinessCalendar | undefined,
  now: Date = kstWallNow(),
): Booking {
  const issues: BookingIssue[] = [];

  const pickup = resolvePickup(link.pickup, calendar, now);
  if (typeof pickup === "string") issues.push({ field: "pickup", reason: pickup });

  const sizes = product.cakeSizeOptions.filter((s) => s.visible === VisibleStatus.ENABLE);
  const size = findNamed(sizes, link.size ?? "", sizeOptionLabel);
  if (!size && (sizes.length || link.size))
    issues.push({ field: "size", reason: link.size ? "unknown" : "missing" });

  const options = getVisibleCustomOptions(product.customOptions);
  const wanted = new Map<CustomOption, string[]>();
  for (const [key, value] of link.options) {
    const option = findNamed(options, key, (o) => o.name);
    if (!option) issues.push({ field: "option", reason: "unknown", value: key });
    else if (value) wanted.set(option, [...(wanted.get(option) ?? []), value]);
  }
  const selections: OptionSelections = {};
  for (const [option, values] of wanted) {
    const read = readSelection(option, values);
    if ("field" in read) issues.push(read);
    else selections[option.id] = read;
  }
  for (const option of options) {
    const isReported = issues.some((i) => i.field === "option" && i.option === option);
    if (!option.required || isReported || hasSelectionValue(option, selections[option.id]))
      continue;
    const reason = option.type === CustomOptionType.IMAGE ? "photo" : "missing";
    issues.push({ field: "option", reason, option });
  }

  const item = buildOrderItem({
    size,
    options,
    selections,
    requestMessage: link.note,
    quantity: link.quantity,
  });
  return {
    pickupAt: pickup instanceof Date ? pickup : null,
    item,
    totalPrice:
      item.quantity *
      calculateItemPrice({
        basePrice: product.salePrice,
        sizePrice: item.sizePrice,
        optionsPrice: item.optionsPrice,
      }),
    issues,
  };
}

/** 예약 창을 이 내용으로 연다: 다 찼으면 예약 확인, 아니면 옵션 고르기(채운 것은 그대로). 동의는 손님이 한다 */
export function bookingToDraft(
  booking: Booking,
  product: Pick<Product, "id" | "optionsVersion">,
): ReservationDraft {
  const isComplete = booking.issues.length === 0;
  return {
    productId: product.id,
    optionsVersion: product.optionsVersion,
    savedAt: Date.now(),
    selectedDate: booking.pickupAt?.toISOString() ?? null,
    orderItems: isComplete ? [booking.item] : [],
    openItem: isComplete ? undefined : booking.item,
    reserverName: "",
    reserverPhone: "",
    agreements: { payment: false, refund: false, optionChange: false },
  };
}

/** 예약 창에서 고른 내용 → 채운 주소. 사진과 두 번째 상품부터는 담지 못한다 */
export function bookingLinkFromItem(pickupAt: Date | null, item: OrderItem): BookingLink {
  return {
    pickup: pickupAt ? formatBookingPickup(pickupAt) : null,
    size: item.sizeId || null,
    options: Object.entries(item.selections).map(([id, selection]): [string, string] => [
      id,
      selection.choiceIds?.join(",") ?? selection.text?.trim() ?? "",
    ]),
    quantity: item.quantity,
    note: item.requestMessage.trim(),
  };
}
