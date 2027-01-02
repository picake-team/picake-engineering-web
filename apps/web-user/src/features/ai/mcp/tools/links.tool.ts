import * as z from "zod";
import { toAbsoluteUrl } from "@/apps/web-user/common/utils/metadata.util";
import {
  AiToolError,
  designIdFrom,
  findAreas,
  getCake,
  getShop,
} from "@/apps/web-user/features/ai/apis/catalog.api";
import { defineTool } from "@/apps/web-user/features/ai/mcp/define-tool";
import { cakeId, date, shopId } from "@/apps/web-user/features/ai/mcp/tools/inputs";
import { readableUrl } from "@/apps/web-user/features/ai/utils/ai-link.util";
import {
  bookingLinkText,
  closedDayNote,
  quoteLinkText,
} from "@/apps/web-user/features/ai/utils/ai-order-text.util";
import { isQuoteCake } from "@/apps/web-user/features/ai/utils/ai-text.util";
import { getDesign } from "@/apps/web-user/features/design/utils/design.util";
import { SalesStatus, type Product } from "@/apps/web-user/features/product/types/product.type";
import {
  bookingLinkFromItem,
  buildBookingHref,
  resolveBooking,
  type BookingLink,
} from "@/apps/web-user/features/product/utils/booking-link.util";
import {
  QUOTE_DISTANCE_STOPS,
  QUOTE_LIMITS,
  QUOTE_SIZE_OPTIONS,
} from "@/apps/web-user/features/quote/constants/quote.constant";
import type { QuoteAreaOption } from "@/apps/web-user/features/quote/types/quote.type";
import { isSidoName, pickArea } from "@/apps/web-user/features/quote/utils/area-from-place.util";
import { buildQuoteNewHref } from "@/apps/web-user/features/quote/utils/quote-href.util";
import {
  fillProduct,
  fillStore,
  readQuoteLink,
} from "@/apps/web-user/features/quote/utils/quote-link.util";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

const NO_PERSONAL_DATA =
  "Do not include names, phone numbers or addresses; the user gives contact details on Picake";

async function getOpenShop(id: string): Promise<StoreInfo> {
  const shop = await getShop(id);
  if (shop.acceptsReservations === false) {
    throw new AiToolError(
      `${shop.name}은(는) 지금 주문을 받지 않는 가게예요. 다른 가게를 찾아 주세요.`,
    );
  }
  return shop;
}

async function getCakeOnSale(id: string): Promise<Product> {
  const cake = await getCake(id);
  if (cake.salesStatus !== SalesStatus.ENABLE) {
    throw new AiToolError(
      `${cake.name}은(는) 지금 판매를 멈춘 상품이라 주문할 수 없어요. 다른 케이크를 찾아 주세요.`,
    );
  }
  return cake;
}

/** 동네 이름을 한 곳으로 정한다. 못 정하면 왜인지 알려 주고 링크에서는 비워 둔다 */
async function settleArea(
  query: string | undefined,
): Promise<{ area: QuoteAreaOption | null; note: string | false }> {
  if (!query) return { area: null, note: false };
  if (isSidoName(query)) {
    const note = `"${query}"만으로는 넓어요. 어느 구나 동인지 물어봐 주세요(예: "서울 마포구", "연남동")`;
    return { area: null, note };
  }
  const areas = await findAreas(query);
  const area = pickArea(query, areas);
  if (area) return { area, note: false };
  const names = areas.map((a) => a.fullName).join(", ");
  return {
    area: null,
    note: names
      ? `"${query}"에 맞는 동네가 여럿이에요. 어디인지 물어봐 주세요: ${names}`
      : `"${query}"이(가) 어디인지 찾지 못했어요. 시·군·구나 동 이름이 필요해요(예: "서울 마포구", "연남동")`,
  };
}

export const createQuoteRequestLink = defineTool({
  name: "create_quote_request_link",
  title: "견적 요청서 링크 만들기",
  description:
    "Makes a link to a Picake(픽케이크) quote request form already filled with the pickup date and time, place, design, size, budget and wishes the user has decided. Ask one shop (cake_id or shop_id), or all cake shops near an area, including shops not listed on Picake. Every field is optional; the result lists what is filled and what is still missing. This tool sends nothing: the user opens the link, checks it, signs in and presses the send button, and shops then reply with prices.",
  input: z.object({
    cake_id: cakeId
      .optional()
      .describe("Ask the shop that sells this cake (QUOTE cakes), using its photo as the design"),
    shop_id: shopId.optional().describe("Ask this shop. Not needed with cake_id"),
    only_this_shop: z
      .boolean()
      .default(true)
      .describe("With shop_id: false also asks other shops near the area"),
    area: z
      .string()
      .max(50)
      .optional()
      .describe(
        'Where the user will pick up, e.g. "서울 마포구 연남동", "수원시 장안구", "강남역". Needed unless only one shop is asked',
      ),
    distance: z
      .enum(QUOTE_DISTANCE_STOPS.map(String))
      .optional()
      .describe("How far from the area to ask, in km. SIDO: the whole province or city. Default 3"),
    pickup_date: date.optional().describe("YYYY-MM-DD, from today to one year ahead (Korea)"),
    pickup_hour_from: z
      .int()
      .min(0)
      .max(23)
      .optional()
      .describe(
        "Earliest pickup hour, 0-23 Korea time. Give both hours, or neither for any time that day",
      ),
    pickup_hour_to: z.int().min(1).max(24).optional().describe("Latest pickup hour, 1-24"),
    design_ids: z
      .array(z.string().max(300))
      .max(QUOTE_LIMITS.MAX_PHOTOS)
      .optional()
      .describe("design_id values from search_designs, used as reference photos"),
    description: z
      .string()
      .max(QUOTE_LIMITS.DESCRIPTION_MAX)
      .optional()
      .describe(
        `The cake the user wants, in Korean: shape, color, decoration, flavor, lettering text. ${NO_PERSONAL_DATA}`,
      ),
    size: z
      .string()
      .max(QUOTE_LIMITS.SIZE_TEXT_MAX)
      .optional()
      .describe(
        `One of: ${QUOTE_SIZE_OPTIONS.map((o) => `${o.label} ${o.people}`).join(", ")}. With cake_id: a size name from get_cake_details, or another size in words, e.g. "3호, 15명쯤"`,
      ),
    budget_min: z.int().min(0).optional().describe("KRW. Only for a lower limit"),
    budget_max: z
      .int()
      .min(0)
      .optional()
      .describe(
        "KRW, the most the user wants to spend. The form picks the price range it falls in",
      ),
    note: z
      .string()
      .max(QUOTE_LIMITS.REQUEST_NOTE_MAX)
      .optional()
      .describe(`Extra requests such as allergies or candles, in Korean. ${NO_PERSONAL_DATA}`),
  }),
  async run(input, links) {
    const now = new Date();
    const cake = input.cake_id ? await getCakeOnSale(input.cake_id) : null;
    if (cake && !isQuoteCake(cake)) {
      throw new AiToolError(
        `${cake.name}은(는) 값이 정해진 바로 예약 상품이에요. create_booking_link(cake_id)로 만들어 주세요. 다른 디자인을 원하면 cake_id 대신 shop_id(${cake.storeId})로 이 가게에 물어볼 수 있어요.`,
      );
    }
    const shopKey = cake?.storeId ?? input.shop_id;
    const shop = shopKey ? await getOpenShop(shopKey) : null;
    const only = !!cake || (!!shop && input.only_this_shop);
    const { area, note } = await settleArea(only ? undefined : input.area);
    const designIds = (input.design_ids ?? []).map(designIdFrom);
    const unknownDesigns = designIds.filter((id) => !getDesign(id));
    const size = input.size?.trim();
    const preset = QUOTE_SIZE_OPTIONS.find((o) => o.label === size)?.value;

    // 한글이 들어가는 칸은 뒤에 둔다 — 한글에서 주소를 끊는 앱에서도 날짜·크기·예산은 남는다
    const href = buildQuoteNewHref("AI", {
      utm_source: links.source,
      productId: cake?.id,
      storeId: cake ? null : shop?.id,
      only: shop && !cake && only ? 1 : null,
      date: input.pickup_date,
      hourFrom: input.pickup_hour_from,
      hourTo: input.pickup_hour_to,
      distance: area && input.distance,
      size: cake ? size : preset,
      budgetMin: input.budget_min,
      budgetMax: input.budget_max,
      designId: designIds.filter((id) => !unknownDesigns.includes(id)).join(","),
      area: area?.fullName,
      q: input.description?.trim(),
      note: input.note?.trim(),
    });

    // 화면이 읽는 것과 같은 함수로 되읽어, 무엇이 채워지는지 그대로 알려 준다
    let link = readQuoteLink(new URL(toAbsoluteUrl(href)).searchParams, now)!;
    if (cake) link = fillProduct(link, cake);
    else if (shop) link = fillStore(link, shop);
    if (area) link = { ...link, init: { ...link.init, area } };

    const { pickup_hour_from: from, pickup_hour_to: to } = input;
    const isHourChanged = from !== link.init.hourFrom || to !== link.init.hourTo;
    const notes = {
      pickup:
        !!input.pickup_date &&
        `픽업 날짜 — ${input.pickup_date}은(는) 고를 수 없어요. 오늘부터 1년 안이어야 해요`,
      area: note,
      design:
        unknownDesigns.length > 0 &&
        `없는 디자인 번호라 넣지 않았어요: ${unknownDesigns.join(", ")}. search_designs로 다시 찾아 주세요`,
      hours:
        isHourChanged &&
        "픽업 시각 — 몇 시부터 몇 시까지 되는지 둘 다 있어야 해요. 물어보고 pickup_hour_from과 pickup_hour_to를 같이 넣어 주세요",
      closedDay: only && closedDayNote(shop?.businessCalendar, link.init.pickupDate),
      size:
        !!size &&
        !preset &&
        `크기 — "${size}"은(는) 고를 수 없어요. ${QUOTE_SIZE_OPTIONS.map((o) => `${o.label}(${o.people})`).join(", ")} 중에서 골라 주세요. 정확한 크기는 note에 적어도 돼요`,
    };
    return quoteLinkText(readableUrl(toAbsoluteUrl(href)), link, notes, cake, now);
  },
});

export const createBookingLink = defineTool({
  name: "create_booking_link",
  title: "예약 링크 만들기",
  description:
    "Makes a link to a Picake(픽케이크) booking form already filled with a fixed-price cake (order method RESERVATION), pickup time, size, options and quantity, and calculates the price. Checks them against the shop's pickup hours and the cake's options, and lists anything missing or not possible. This tool books nothing: the user opens the link, checks it, signs in and presses the booking button, the shop confirms, and the user then pays the shop by bank transfer.",
  input: z.object({
    cake_id: cakeId,
    pickup_at: z
      .string()
      .max(30)
      .optional()
      .describe("Pickup time in Korea, YYYY-MM-DDTHH:mm, on the hour or half hour"),
    size: z.string().max(50).optional().describe("Size name or id from get_cake_details"),
    options: z
      .array(
        z.object({
          option: z.string().max(100).describe("Option name or id"),
          value: z
            .string()
            .max(500)
            .describe("Choice name or id (several: comma separated), or the text to write"),
        }),
      )
      .max(30)
      .optional()
      .describe("Options from get_cake_details"),
    quantity: z.int().min(1).max(999).default(1),
    note: z
      .string()
      .max(200)
      .optional()
      .describe(`Request to the shop, in Korean. ${NO_PERSONAL_DATA}`),
  }),
  async run(input, links) {
    const cake = await getCakeOnSale(input.cake_id);
    if (isQuoteCake(cake)) {
      throw new AiToolError(
        `${cake.name}은(는) 가게가 값을 알려 주는 견적 받기 상품이에요. create_quote_request_link(cake_id)로 만들어 주세요.`,
      );
    }
    const { businessCalendar } = await getOpenShop(cake.storeId);
    const link: BookingLink = {
      pickup: input.pickup_at?.trim() || null,
      size: input.size?.trim() || null,
      options: (input.options ?? []).map((o) => [o.option.trim(), o.value.trim()]),
      quantity: input.quantity,
      note: input.note?.trim() ?? "",
    };
    const booking = resolveBooking(link, cake, businessCalendar);
    // 고를 수 없는 값은 빼고 번호로 적는다
    const href = buildBookingHref(cake.id, bookingLinkFromItem(booking.pickupAt, booking.item), {
      entry_point: "ai",
      utm_source: links.source,
    });
    return bookingLinkText(readableUrl(toAbsoluteUrl(href)), link, booking, cake, businessCalendar);
  },
});
