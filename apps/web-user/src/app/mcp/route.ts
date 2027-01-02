import { createMcpHandler } from "@modelcontextprotocol/server";
import { createPicakeMcpServer } from "@/apps/web-user/features/ai/mcp/mcp-server";

/**
 * AI 연결 주소(MCP, Streamable HTTP). 로그인·세션 없이 요청 하나에 답 하나.
 * 도구와 안내는 features/ai/mcp. 사람이 브라우저로 열면 같은 내용을 글로 적은 /llms.txt로 보낸다
 */
export const maxDuration = 30;

const MAX_BODY_BYTES = 64 * 1024;

const handler = createMcpHandler((ctx) => createPicakeMcpServer(ctx.requestInfo), {
  maxRequestBodySize: MAX_BODY_BYTES,
});

/** 브라우저에서 도는 AI 도구(MCP Inspector 등)도 부를 수 있게. 쿠키를 쓰지 않는 공개 정보라 모두에게 연다 */
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Expose-Headers": "*",
  "Access-Control-Max-Age": "86400",
};

async function handle(request: Request): Promise<Response> {
  const response = await handler.fetch(request);
  for (const [name, value] of Object.entries(CORS_HEADERS)) response.headers.set(name, value);
  return response;
}

export const POST = handle;
export const DELETE = handle;

export function GET(request: Request): Response | Promise<Response> {
  const isBrowser = request.headers.get("accept")?.includes("text/html");
  return isBrowser ? Response.redirect(new URL("/llms.txt", request.url), 302) : handle(request);
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
