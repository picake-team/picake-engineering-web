import { findCakes, findShops } from "@/apps/web-user/features/ai/apis/catalog.api";
import { buildLlmsText } from "@/apps/web-user/features/ai/utils/llms-text.util";
import { visibleDesigns } from "@/apps/web-user/features/design/utils/design.util";
import { SortBy } from "@/apps/web-user/features/product/types/product.type";

const MAX_ITEMS = 100;
const MAX_DESIGNS = 40;

/**
 * AI가 읽는 사이트 안내. 열 때마다 새로 만든다 — 저장해 두면 가끔 오는 AI가 늘 옛 목록을 받고, 목록을 못 받은 글이 남는다.
 * 목록을 받지 못하면 안내만 주고 그렇다고 적는다
 */
export async function GET() {
  const page = { page: 1, limit: MAX_ITEMS };
  const [shops, cakes] = await Promise.all([
    findShops({ sortBy: "popular", ...page }).then(
      (r) => r.shops,
      () => null,
    ),
    findCakes({ sortBy: SortBy.POPULAR, ...page }).then(
      (r) => r.cakes,
      () => null,
    ),
  ]);
  const body = buildLlmsText(
    { shops, cakes, designs: visibleDesigns().slice(0, MAX_DESIGNS) },
    new Date(),
  );
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
