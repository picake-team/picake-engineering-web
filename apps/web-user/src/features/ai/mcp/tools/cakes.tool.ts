import * as z from "zod";
import { findCakes, findPlace, getCake } from "@/apps/web-user/features/ai/apis/catalog.api";
import { defineTool } from "@/apps/web-user/features/ai/mcp/define-tool";
import { cakeId, categories, page, region } from "@/apps/web-user/features/ai/mcp/tools/inputs";
import { cakeDetailText, cakeItemText } from "@/apps/web-user/features/ai/utils/ai-text.util";
import { SortBy } from "@/apps/web-user/features/product/types/product.type";
import { MAP_LIST_SIZE_OPTIONS } from "@/apps/web-user/features/store/constants/map.constant";

const PAGE_SIZE = 10;
const NEARBY_SIZE = 5;

/** 맞는 상품·가게가 없을 때 AI가 이어서 할 일 */
export const QUOTE_HINT =
  "맞는 상품이나 가까운 가게가 없어도 견적은 받을 수 있어요. search_designs로 디자인을 고르거나 손님이 원하는 모양을 글로 정리해 create_quote_request_link(area)로 만들면, 받을 동네 근처 케이크 가게에 물어봐요.";

const won = z.int().min(0).max(10_000_000);

export const searchCakes = defineTool({
  name: "search_cakes",
  title: "케이크 찾기",
  description:
    "Searches custom cakes that shops sell on Picake(픽케이크) by keyword, area, occasion or style, size, price and order method. Returns each cake's name, shop, price, sizes, cake_id, page URL and photo URL. When the area has no match, returns the closest cakes instead.",
  input: z.object({
    query: z
      .string()
      .max(50)
      .optional()
      .describe('Short Korean keyword without the area, e.g. "환갑", "떡케이크", "토끼"'),
    region: region.optional(),
    categories: categories.optional(),
    size: z
      .enum(MAP_LIST_SIZE_OPTIONS)
      .optional()
      .describe("도시락 (1 person) < 미니 < 1호 (2-4) < 2호 < 3호"),
    min_price: won.optional().describe("KRW"),
    max_price: won.optional().describe("KRW"),
    order_method: z
      .enum(["QUOTE", "RESERVATION"])
      .optional()
      .describe("QUOTE: the shop replies with a price. RESERVATION: fixed price, booked directly"),
    sort: z
      .enum([
        SortBy.POPULAR,
        SortBy.LATEST,
        SortBy.PRICE_ASC,
        SortBy.PRICE_DESC,
        SortBy.RATING_AVG,
        SortBy.REVIEW_COUNT,
      ])
      .default(SortBy.POPULAR),
    page,
  }),
  async run(input, links) {
    const place = input.region ? await findPlace(input.region) : undefined;
    const filters = {
      search: input.query,
      productCategoryTypes: input.categories,
      sizes: input.size ? [input.size] : undefined,
      minPrice: input.min_price,
      maxPrice: input.max_price,
      orderMethod: input.order_method,
    };
    const { cakes, hasNext } = await findCakes({
      ...filters,
      regions: place?.regions,
      sortBy: input.sort,
      page: input.page,
      limit: PAGE_SIZE,
    });
    if (cakes.length) {
      return [
        `${place ? `${place.label} ` : ""}케이크 ${cakes.length}개${hasNext ? ` (다음은 page ${input.page + 1})` : ""}`,
        ...cakes.map((c) => cakeItemText(c, links)),
        "크기·옵션·주문하는 법은 get_cake_details(cake_id)에 있어요.",
      ].join("\n\n");
    }
    if (input.page > 1) return "더 보여 줄 케이크가 없어요.";
    if (!place)
      return `맞는 케이크가 없어요. 검색어를 줄이거나 조건을 빼고 다시 찾아 보세요.\n\n${QUOTE_HINT}`;

    const { latitude, longitude } = place;
    const nearby = await findCakes({
      ...filters,
      ...(latitude === undefined
        ? { sortBy: input.sort }
        : { sortBy: SortBy.DISTANCE, latitude, longitude }),
      page: 1,
      limit: NEARBY_SIZE,
    });
    return [
      `${place.label}에는 맞는 케이크가 없어요.`,
      ...(nearby.cakes.length
        ? [
            latitude === undefined
              ? "다른 동네의 케이크예요."
              : "가까운 순서로 다른 동네의 케이크예요.",
            ...nearby.cakes.map((c) => cakeItemText(c, links, place)),
          ]
        : []),
      QUOTE_HINT,
    ].join("\n\n");
  },
});

export const getCakeDetails = defineTool({
  name: "get_cake_details",
  title: "케이크 자세히 보기",
  description:
    "Gets one cake on Picake(픽케이크): price, sizes and options with their ids, the shop's own description, refund rules, photo URLs, and whether it is ordered by quote or by direct booking. Use it before making an order link.",
  input: z.object({ cake_id: cakeId }),
  run: async ({ cake_id }, links) => cakeDetailText(await getCake(cake_id), links),
});
