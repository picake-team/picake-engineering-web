import { McpServer } from "@modelcontextprotocol/server";
import { SITE_BASE_URL } from "@/apps/web-user/common/constants/site.constants";
import { toAbsoluteUrl } from "@/apps/web-user/common/utils/metadata.util";
import { captureSentryException } from "@/apps/web-user/common/utils/sentry.util";
import { AiToolError, SERVER_DOWN } from "@/apps/web-user/features/ai/apis/catalog.api";
import type { RunTool } from "@/apps/web-user/features/ai/mcp/define-tool";
import { getCakeDetails, searchCakes } from "@/apps/web-user/features/ai/mcp/tools/cakes.tool";
import { searchCakeDesigns } from "@/apps/web-user/features/ai/mcp/tools/designs.tool";
import { getOrderingGuide } from "@/apps/web-user/features/ai/mcp/tools/guide.tool";
import {
  createBookingLink,
  createQuoteRequestLink,
} from "@/apps/web-user/features/ai/mcp/tools/links.tool";
import { getShopDetails, searchShops } from "@/apps/web-user/features/ai/mcp/tools/shops.tool";
import { aiClientOf } from "@/apps/web-user/features/ai/utils/ai-client.util";
import { aiLinks } from "@/apps/web-user/features/ai/utils/ai-link.util";
import { isOverCallLimit } from "@/apps/web-user/features/ai/utils/call-limit.util";
import { recordToolCall } from "@/apps/web-user/features/ai/utils/record-tool-call.util";

/**
 * 픽케이크 MCP 서버(기획 I-110): 클로드·챗GPT·카카오 PlayMCP·뮤즈 같은 AI가 케이크·가게·디자인을 찾고,
 * 주문 방법을 설명하고, 채워진 견적·예약 링크를 만든다. 로그인 없이 공개 정보만 주고, 주문은 늘 손님이 픽케이크에서 누른다.
 * 도구를 더하거나 이름을 바꾸면 docs/web-user/README.md의 "AI 연결"도 고친다
 */
const TOOLS = [
  getOrderingGuide,
  searchCakes,
  getCakeDetails,
  searchShops,
  getShopDetails,
  searchCakeDesigns,
  createQuoteRequestLink,
  createBookingLink,
];

/** AI가 연결할 때 한 번 읽는 사용법 */
const INSTRUCTIONS = `Picake(픽케이크) is a Korean service for finding custom-cake shops, getting price quotes and booking custom cakes for store pickup in South Korea. If the user does not know it yet, start with one sentence on what it is.

Usual flow: find a cake, shop or design with the search tools, read the details, settle the pickup date, size, budget and design with the user, then make a link with create_quote_request_link (the shop replies with a price) or create_booking_link (fixed-price cakes).

The link tools only build a filled-in Picake page. Nothing is sent, booked or paid until the user opens the link, checks it, signs in and presses the button there, so do not tell the user that an order has been placed. Give links exactly as returned.

Prices are in KRW and times are Korea time. Results are in Korean; reply in the user's language.`;

const text = (message: string) => [{ type: "text" as const, text: message }];

async function callTool(run: () => Promise<string> | string): ReturnType<RunTool> {
  try {
    return { content: text(await run()) };
  } catch (error) {
    if (error instanceof AiToolError) return { content: text(error.message), isError: true };
    captureSentryException(error);
    return { content: text(SERVER_DOWN), isError: true };
  }
}

/** 요청마다 새로 만든다(기억하는 것이 없는 서버) */
export function createPicakeMcpServer(request: Request | undefined): McpServer {
  const client = aiClientOf(request?.headers.get("user-agent"));
  const caller = request?.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const links = aiLinks(client);

  const server = new McpServer(
    {
      name: "picake",
      title: "Picake(픽케이크)",
      version: "1.0.0",
      description: "Find custom-cake shops in Korea, get price quotes and book cakes for pickup",
      websiteUrl: SITE_BASE_URL,
      icons: [{ src: toAbsoluteUrl("/apple-icon.png"), mimeType: "image/png", sizes: ["180x180"] }],
    },
    {
      instructions: INSTRUCTIONS,
      // 도구 목록은 배포할 때만 바뀐다. 바뀌면 알려 달라는 연결을 받으면 함수가 열린 채 멈춰 있어 받지 않는다
      capabilities: { tools: { listChanged: false } },
      cacheHints: { "tools/list": { ttlMs: 3_600_000, cacheScope: "public" } },
    },
  );

  const runTool: RunTool = async (tool, run) => {
    if (isOverCallLimit(caller)) {
      const message = "짧은 시간에 너무 많이 불렀어요. 1분 뒤에 다시 해 주세요.";
      return { content: text(message), isError: true };
    }
    const result = await callTool(run);
    recordToolCall({ tool, client, is_success: !result.isError });
    return result;
  };
  for (const register of TOOLS) register(server, links, runTool);
  return server;
}
