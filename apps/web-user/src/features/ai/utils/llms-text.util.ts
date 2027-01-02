import { SITE_BASE_URL } from "@/apps/web-user/common/constants/site.constants";
import { formatStoreArea } from "@/apps/web-user/common/utils/address.util";
import { toKstWall } from "@/apps/web-user/common/utils/kst-wall.util";
import {
  MCP_URL,
  ORDERING_GUIDE,
  SERVICE_SUMMARY,
} from "@/apps/web-user/features/ai/constants/service-guide.constant";
import { aiLinks, readableUrl } from "@/apps/web-user/features/ai/utils/ai-link.util";
import {
  isQuoteCake,
  openHoursText,
  sizeChoices,
} from "@/apps/web-user/features/ai/utils/ai-text.util";
import { bullets, joinText, sections } from "@/apps/web-user/features/ai/utils/markdown.util";
import type { Design } from "@/apps/web-user/features/design/types/design.type";
import { designCaption } from "@/apps/web-user/features/design/utils/design.util";
import type { Product } from "@/apps/web-user/features/product/types/product.type";
import { buildBookingHref } from "@/apps/web-user/features/product/utils/booking-link.util";
import { formatProductPrice } from "@/apps/web-user/features/product/utils/product-price.util";
import {
  QUOTE_DISTANCE_STOPS,
  QUOTE_LIMITS,
  QUOTE_SIZE_OPTIONS,
} from "@/apps/web-user/features/quote/constants/quote.constant";
import { buildQuoteNewHref } from "@/apps/web-user/features/quote/utils/quote-href.util";
import { fromYmd, todayKstYmd, toYmd } from "@/apps/web-user/features/quote/utils/quote-time.util";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

/** 어느 AI인지 모르는 곳에서 온 주소(hq 매일 방문 리포트가 "AI"로 센다) */
const links = aiLinks("ai");
const FROM = { utm_source: links.source };

const link = (name: string, url: string, note: string) => `[${name}](${url}): ${note}`;

/** 2주 뒤(예시 주소가 지난 날짜가 되지 않게) */
function exampleDate(now: Date): string {
  const day = fromYmd(todayKstYmd(now));
  day.setDate(day.getDate() + 14);
  return toYmd(day);
}

/** 채운 주소 만드는 법. 받는 값의 정본은 quote-link.util·booking-link.util이다 */
function linkGuide(date: string): string {
  const quote = buildQuoteNewHref("AI", {
    ...FROM,
    date,
    hourFrom: 14,
    hourTo: 17,
    distance: 5,
    size: "1호",
    budgetMax: 70_000,
    area: "서울 마포구 연남동",
    q: "하트 모양 분홍 케이크",
  });
  const booking = buildBookingHref(
    "상품번호",
    {
      pickup: `${date}T15:00`,
      size: "2호",
      options: [["맛", "초코"]],
      quantity: 1,
      note: "초 3개 주세요",
    },
    { entry_point: "ai", ...FROM },
  );
  const sizes = QUOTE_SIZE_OPTIONS.map((o) => `${o.label}(${o.people})`).join(", ");
  return sections(
    `## AI가 손님을 도울 때
- 연결(MCP, Streamable HTTP): ${MCP_URL} — 케이크·가게·디자인 찾기와 견적·예약 링크 만들기는 로그인 없이 돼요. 손님이 계정을 연결하면(OAuth) 견적 요청과 예약을 보내고, 내 예약·견적·채팅을 보고 바꿀 수 있어요.
- 연결을 쓸 수 없으면 아래 형식으로 내용을 채운 주소를 만들어 손님에게 주세요. 주소만으로는 아무것도 보내거나 예약하지 않아요. 손님이 열어서 확인하고 로그인한 뒤 직접 눌러요.
- 값은 모두 선택이에요. 빠졌거나 맞지 않는 값은 그 칸만 비고 손님이 골라요. 이름·전화번호 같은 개인정보는 넣지 마세요.`,
    `### 견적 요청서 주소
${readableUrl(`${SITE_BASE_URL}${quote}`)}
${bullets(
  "date: 픽업 날짜(YYYY-MM-DD, 오늘부터 1년 안)",
  "hourFrom, hourTo: 픽업 시각(0~24시, 한국 시간). 없으면 아무 때나",
  'area: 받을 동네("서울 마포구 연남동")',
  `distance: 동네에서 얼마나 멀리까지(${QUOTE_DISTANCE_STOPS.join(", ")}. 숫자는 km, SIDO는 시·도 전체)`,
  `size: ${sizes}. productId가 있으면 그 상품의 크기 이름이나 원하는 크기를 적은 글`,
  "budgetMax: 얼마까지 쓸지(원). budgetMin은 얼마 이상인지. 화면은 그 금액이 드는 칸을 골라 둬요",
  `q: 원하는 케이크 설명(${QUOTE_LIMITS.DESCRIPTION_MAX}자까지)`,
  `note: 요청 사항(${QUOTE_LIMITS.REQUEST_NOTE_MAX}자까지)`,
  `designId: 디자인 모음의 번호(쉼표로 ${QUOTE_LIMITS.MAX_PHOTOS}개까지. ${SITE_BASE_URL}/design/<번호>)`,
  `productId: "견적 받기" 상품의 번호 — 그 가게에만 물어봐요(area는 필요 없어요)`,
  "storeId와 only=1: 그 가게에만 물어봐요. only를 빼면 area 근처 가게에도 같이 물어봐요",
)}`,
    `### 예약 주소("바로 예약" 상품)
${readableUrl(`${SITE_BASE_URL}${booking}`)}
${bullets(
  "pickup: 픽업 일시(한국 시간, 30분 단위). 아래 가게 목록의 픽업할 수 있는 때 안에서",
  "size: 크기 이름이나 번호. 크기와 꼭 고를 옵션은 상품 화면 글에 있어요",
  "opt.<옵션 이름이나 번호>: 고른 값(여러 개는 쉼표로)이나 적을 글",
  "quantity: 수량",
  "note: 요청 사항(200자까지)",
)}`,
  );
}

function cakeLine(cake: Product): string {
  const shop = `${cake.storeName} (${formatStoreArea(cake.pickupRoadAddress || cake.pickupAddress)})`;
  const isQuote = isQuoteCake(cake);
  const sizes = sizeChoices(cake);
  return link(
    cake.name,
    links.cake(cake.id),
    joinText(
      shop,
      formatProductPrice(cake),
      isQuote ? "견적 받기" : "바로 예약",
      !isQuote && sizes && `크기 ${sizes}`,
    ),
  );
}

const shopLine = (shop: StoreInfo, today: Date) =>
  link(
    shop.name,
    links.shop(shop.id),
    joinText(
      shop.roadAddress || shop.address,
      shop.minProductPrice !== null && `${shop.minProductPrice.toLocaleString()}원부터`,
      shop.businessCalendar && `픽업할 수 있는 때 ${openHoursText(shop.businessCalendar, today)}`,
    ),
  );

/** 서버에서 못 받은 목록(null)을 "없다"로 읽지 않게 적는다 */
function listSection(title: string, lines: string[] | undefined): string | false {
  if (!lines) return `## ${title}\n지금은 목록을 불러오지 못했어요. 잠시 뒤 다시 읽어 주세요.`;
  return lines.length > 0 && `## ${title}\n${bullets(...lines)}`;
}

interface LlmsTextData {
  /** 못 받았으면 null */
  shops: StoreInfo[] | null;
  cakes: Product[] | null;
  designs: Design[];
}

/** AI가 읽는 사이트 안내(/llms.txt). 서비스 설명·주문 방법은 MCP의 get_ordering_guide와 같은 글이다 */
export function buildLlmsText({ shops, cakes, designs }: LlmsTextData, now: Date): string {
  const today = toKstWall(now);
  return sections(
    "# 픽케이크 (Picake)",
    `> ${SERVICE_SUMMARY}`,
    ORDERING_GUIDE,
    linkGuide(exampleDate(now)),
    listSection(
      "케이크 가게",
      shops?.map((s) => shopLine(s, today)),
    ),
    listSection("케이크", cakes?.map(cakeLine)),
    `## 케이크 디자인\n${bullets(...designs.map((d) => link(d.name, links.design(d.id), designCaption(d))))}`,
    `## 더 보기
- [모든 상품·가게·디자인 주소](${SITE_BASE_URL}/sitemap.xml)
- [픽케이크 소개와 사장님 안내](https://info.picakes.com/llms.txt)`,
  ).concat("\n");
}
