import * as z from "zod";
import { kstWallNow } from "@/apps/web-user/common/utils/kst-wall.util";
import {
  findCakes,
  findPlace,
  findShops,
  getShop,
} from "@/apps/web-user/features/ai/apis/catalog.api";
import { defineTool } from "@/apps/web-user/features/ai/mcp/define-tool";
import { QUOTE_HINT } from "@/apps/web-user/features/ai/mcp/tools/cakes.tool";
import {
  categories,
  date,
  page,
  region,
  shopId,
} from "@/apps/web-user/features/ai/mcp/tools/inputs";
import { shopDetailText, shopItemText } from "@/apps/web-user/features/ai/utils/ai-text.util";
import { SortBy } from "@/apps/web-user/features/product/types/product.type";

const PAGE_SIZE = 10;
const NEARBY_SIZE = 5;
/** 가게 하나에 같이 보여 줄 케이크 수 */
const SHOP_CAKES = 20;

export const searchShops = defineTool({
  name: "search_shops",
  title: "케이크 가게 찾기",
  description:
    "Searches custom-cake shops on Picake(픽케이크) by area, name, occasion or style, and whether they are open for pickup on a date. Returns each shop's address, starting price, shop_id and page URL. When the area has no match, returns the closest shops instead.",
  input: z.object({
    region: region.optional(),
    query: z.string().max(50).optional().describe("Shop name or keyword in Korean"),
    categories: categories.optional(),
    open_on: date
      .optional()
      .describe("Only shops open for pickup on this date (YYYY-MM-DD, Korea)"),
    page,
  }),
  async run(input, links) {
    const place = input.region ? await findPlace(input.region) : undefined;
    const filters = {
      search: input.query,
      productCategoryTypes: input.categories,
      ...(input.open_on
        ? { pickupFilterDate: input.open_on, pickupFilterPeriod: "fullday" as const }
        : {}),
    };
    const { shops, hasNext } = await findShops({
      ...filters,
      regions: place?.regions,
      sortBy: "popular",
      page: input.page,
      limit: PAGE_SIZE,
    });
    if (shops.length) {
      return [
        `${place ? `${place.label} ` : ""}케이크 가게 ${shops.length}곳${hasNext ? ` (다음은 page ${input.page + 1})` : ""}`,
        ...shops.map((s) => shopItemText(s, links)),
        "여는 시간·규정·파는 케이크는 get_shop_details(shop_id)에 있어요.",
      ].join("\n\n");
    }
    if (input.page > 1) return "더 보여 줄 가게가 없어요.";
    if (!place) return `맞는 가게가 없어요. 조건을 빼고 다시 찾아 보세요.\n\n${QUOTE_HINT}`;

    const { latitude, longitude } = place;
    const nearby = await findShops({
      ...filters,
      ...(latitude === undefined
        ? { sortBy: "popular" as const }
        : { sortBy: "distance" as const, latitude, longitude }),
      page: 1,
      limit: NEARBY_SIZE,
    });
    return [
      `${place.label}에는 맞는 가게가 없어요.`,
      ...(nearby.shops.length
        ? [
            latitude === undefined
              ? "다른 동네의 가게예요."
              : "가까운 순서로 다른 동네의 가게예요.",
            ...nearby.shops.map((s) => shopItemText(s, links, place)),
          ]
        : []),
      QUOTE_HINT,
    ].join("\n\n");
  },
});

export const getShopDetails = defineTool({
  name: "get_shop_details",
  title: "케이크 가게 자세히 보기",
  description:
    "Gets one cake shop on Picake(픽케이크): address, pickup days and hours, the shop's own introduction, refund rules and the cakes it sells.",
  input: z.object({ shop_id: shopId }),
  async run({ shop_id }, links) {
    const shop = await getShop(shop_id);
    const { cakes } = await findCakes({
      storeId: shop.id,
      sortBy: SortBy.POPULAR,
      page: 1,
      limit: SHOP_CAKES,
    });
    return shopDetailText(shop, cakes, links, kstWallNow());
  },
});
