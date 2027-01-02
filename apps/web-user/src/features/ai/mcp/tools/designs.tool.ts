import * as z from "zod";
import { defineTool } from "@/apps/web-user/features/ai/mcp/define-tool";
import { categories, page } from "@/apps/web-user/features/ai/mcp/tools/inputs";
import { designItemText } from "@/apps/web-user/features/ai/utils/ai-text.util";
import { searchDesigns } from "@/apps/web-user/features/design/utils/design.util";

const PAGE_SIZE = 10;

export const searchCakeDesigns = defineTool({
  name: "search_designs",
  title: "케이크 디자인 찾기",
  description:
    "Searches the cake design photo collection of Picake(픽케이크) by keyword, occasion or style, to help the user decide on a look. Returns each design's shape, color, decoration, lettering, design_id, page URL and photo URL. A design_id can be attached to a quote request. These are reference photos, not cakes for sale.",
  input: z.object({
    query: z
      .string()
      .max(50)
      .optional()
      .describe(
        'Korean keyword such as shape, color, flavor or theme, e.g. "하트", "초코", "빈티지"',
      ),
    categories: categories.optional(),
    page,
  }),
  run(input, links) {
    const { items, matched } = searchDesigns({
      q: input.query ?? "",
      categories: input.categories ?? [],
    });
    const from = (input.page - 1) * PAGE_SIZE;
    const designs = items.slice(from, from + PAGE_SIZE);
    if (!designs.length) return "더 보여 줄 디자인이 없어요.";
    return [
      matched
        ? `디자인 ${items.length}개 중 ${from + 1}~${from + designs.length}`
        : "딱 맞는 디자인은 없어요. 많이 찾는 디자인이에요.",
      ...designs.map((d) => designItemText(d, links)),
      "마음에 드는 디자인은 create_quote_request_link(design_ids)에 넣어 견적을 받을 수 있어요.",
    ].join("\n\n");
  },
});
