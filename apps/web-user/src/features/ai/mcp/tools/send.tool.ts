import * as z from "zod";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { SITE_BASE_URL } from "@/apps/web-user/common/constants/site.constants";
import { fromKstWall } from "@/apps/web-user/common/utils/kst-wall.util";
import {
  AiToolError,
  findAreas,
  getCakeOnSale,
  getOpenShop,
} from "@/apps/web-user/features/ai/apis/catalog.api";
import { defineSendTool } from "@/apps/web-user/features/ai/mcp/define-tool";
import { isQuoteCake } from "@/apps/web-user/features/ai/utils/ai-text.util";
import { getDesign } from "@/apps/web-user/features/design/utils/design.util";
import type { CreateOrderRequest } from "@/apps/web-user/features/order/types/order.type";
import type { Product } from "@/apps/web-user/features/product/types/product.type";
import {
  readBookingLink,
  resolveBooking,
} from "@/apps/web-user/features/product/utils/booking-link.util";
import { toOrderItemRequest } from "@/apps/web-user/features/product/utils/order-item-request.util";
import { pickArea } from "@/apps/web-user/features/quote/utils/area-from-place.util";
import { quoteChoice } from "@/apps/web-user/features/quote/utils/quote-choice.util";
import { newQuoteDraft } from "@/apps/web-user/features/quote/utils/quote-draft.util";
import {
  fillProduct,
  fillStore,
  firstEmptyStep,
  readQuoteLink,
} from "@/apps/web-user/features/quote/utils/quote-link.util";
import { quoteRequestBody } from "@/apps/web-user/features/quote/utils/quote-request-body.util";

/** 요청서의 확인 단계(firstEmptyStep). 여기까지 오면 다 채운 것이다 */
const CONFIRM_STEP = 6;

const linkFrom = (tool: string) =>
  z.string().max(4000).describe(`The link exactly as ${tool} returned it`);

const wrongLink = (tool: string) => new AiToolError(`${tool}가 준 링크를 그대로 넣어 주세요.`);

const notReady = (tool: string) =>
  new AiToolError(
    `링크에 아직 정하지 않았거나 지금은 고를 수 없는 것이 있어서 보내지 않았어요. ${tool}로 링크를 다시 만들고 "더 정할 것"을 손님과 정해 주세요.`,
  );

function openLink(link: string, tool: string): URL {
  try {
    return new URL(link.trim(), SITE_BASE_URL);
  } catch {
    throw wrongLink(tool);
  }
}

export const sendQuoteRequest = defineSendTool({
  name: "send_quote_request",
  title: "견적 요청 보내기",
  description:
    "Sends the quote request in a link from create_quote_request_link for the user, from their connected Picake(픽케이크) account. The shops that receive it also get the user's name and phone number. First show the user what is filled in and which shops will get it, and wait for a clear yes. The shops then answer with prices: see get_my_quote_request.",
  input: z.strictObject({
    link: linkFrom("create_quote_request_link"),
    share_contact: z
      .literal(true)
      .describe(
        "true only after the user agreed that their name and phone number go to the shops receiving the request",
      ),
  }),
  async prepare({ link: value }) {
    const tool = "create_quote_request_link";
    const { pathname, searchParams } = openLink(value, tool);
    let link = pathname === PATHS.QUOTE.NEW ? readQuoteLink(searchParams, new Date()) : null;
    if (!link) throw wrongLink(tool);

    let cake: Product | null = null;
    if (link.productId) {
      cake = await getCakeOnSale(link.productId);
      await getOpenShop(cake.storeId);
      link = fillProduct(link, cake);
    } else if (link.storeId) {
      link = fillStore(link, await getOpenShop(link.storeId));
    }
    if (link.areaQuery && !link.init.onlyDesignatedStores) {
      const area = pickArea(link.areaQuery, await findAreas(link.areaQuery));
      if (area) link = { ...link, init: { ...link.init, area } };
    }

    const draft = newQuoteDraft(link.init);
    const { pickupDate } = draft;
    const isFilled = firstEmptyStep({ ...link, init: draft }) === CONFIRM_STEP;
    if (!pickupDate || !isFilled || !quoteChoice(draft, cake).ready) throw notReady(tool);
    return {
      body: quoteRequestBody({ ...draft, pickupDate }, cake),
      photos: draft.photos.map(({ remoteUrl, designId }) =>
        remoteUrl
          ? { url: remoteUrl }
          : { design_id: designId, file: getDesign(designId)?.image.file },
      ),
    };
  },
});

export const bookCake = defineSendTool({
  name: "book_cake",
  title: "예약신청 보내기",
  description:
    "Sends the booking in a link from create_booking_link for the user, from their connected Picake(픽케이크) account. The shop confirms it, then the user pays the shop by bank transfer; nothing is paid by this tool. First show the user everything filled in, the total and every line under '예약 전에 알려 드릴 것', and wait for a clear yes.",
  input: z.strictObject({
    link: linkFrom("create_booking_link"),
    agreed_total: z
      .int()
      .positive()
      .describe("The total in KRW the user said yes to. Refused if the price is different now"),
    user_agreed: z
      .literal(true)
      .describe(
        "true only after the user has seen the pickup time, options, total and every line under '예약 전에 알려 드릴 것', and clearly said yes",
      ),
  }),
  async prepare({ link: value, agreed_total: agreedTotal }) {
    const tool = "create_booking_link";
    const { pathname, searchParams } = openLink(value, tool);
    const link = readBookingLink(searchParams);
    if (!link || !pathname.startsWith(PATHS.PRODUCT.DETAIL(""))) throw wrongLink(tool);

    const cake = await getCakeOnSale(pathname);
    if (isQuoteCake(cake)) throw notReady("create_quote_request_link");
    const { businessCalendar } = await getOpenShop(cake.storeId);
    const { pickupAt, item, totalPrice, issues } = resolveBooking(link, cake, businessCalendar);
    if (!pickupAt || issues.length > 0) throw notReady(tool);
    if (totalPrice !== agreedTotal) {
      throw new AiToolError(
        `지금 금액은 ${totalPrice.toLocaleString()}원이에요. 손님에게 이 금액을 알리고 다시 확인을 받아 주세요.`,
      );
    }
    const body: CreateOrderRequest = {
      pickupDate: fromKstWall(pickupAt).toISOString(),
      productId: cake.id,
      productName: cake.name,
      productImages: cake.images,
      productOptionsVersion: cake.optionsVersion,
      totalQuantity: item.quantity,
      totalPrice,
      storeName: cake.storeName,
      pickupAddress: cake.pickupAddress,
      pickupRoadAddress: cake.pickupRoadAddress,
      pickupDetailAddress: cake.pickupDetailAddress,
      pickupZonecode: cake.pickupZonecode,
      pickupLatitude: cake.pickupLatitude,
      pickupLongitude: cake.pickupLongitude,
      items: [toOrderItemRequest(item, cake.cakeSizeOptions, cake.customOptions)],
    };
    return { body };
  },
});

export const SEND_TOOLS = [sendQuoteRequest, bookCake];
