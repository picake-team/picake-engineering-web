import { createMcpHandler, readRequestBody } from "@modelcontextprotocol/server";
import { answerLoginCall } from "@/apps/web-user/features/ai/mcp/login-call";
import { createPicakeMcpServer } from "@/apps/web-user/features/ai/mcp/mcp-server";

/**
 * AI 연결 주소(MCP, Streamable HTTP). 세션 없이 요청 하나에 답 하나.
 * 도구와 안내는 features/ai/mcp, 손님 계정이 필요한 도구만 backend로 넘긴다.
 * 사람이 브라우저로 열면 같은 내용을 글로 적은 /llms.txt로 보낸다
 */
export const maxDuration = 30;

const MAX_BODY_BYTES = 64 * 1024;

const answerHere = (request: Request, loginError?: unknown) =>
  createMcpHandler(() => createPicakeMcpServer(request, loginError), {
    maxRequestBodySize: MAX_BODY_BYTES,
  }).fetch(request);

/** 브라우저에서 도는 AI 도구(MCP Inspector 등)도 부를 수 있게. 쿠키로 로그인하지 않아 모두에게 연다 */
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, *",
  "Access-Control-Expose-Headers": "*",
  "Access-Control-Max-Age": "86400",
};

/** 본문의 JSON. 읽을 수 없으면 null — 그때는 MCP 서버가 까닭을 답한다 */
async function readMessage(request: Request): Promise<unknown> {
  if (request.method !== "POST") return null;
  const body = await readRequestBody(request.clone(), MAX_BODY_BYTES);
  try {
    return body.tooLarge ? null : JSON.parse(body.text);
  } catch {
    return null;
  }
}

/** 묶어 보낸 요청은 안에서 서로 취소하면 답이 끝나지 않아 함수가 시간 한도까지 열려 있다. 새 규격에도 없어 받지 않는다 */
const refuseBatch = () =>
  Response.json(
    {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Batch requests are not supported" },
    },
    { status: 400 },
  );

async function answer(request: Request): Promise<Response> {
  try {
    const message = await readMessage(request);
    if (Array.isArray(message)) return refuseBatch();
    return (await answerLoginCall(request, message)) ?? (await answerHere(request));
  } catch (error) {
    return answerHere(request, error);
  }
}

async function handle(request: Request): Promise<Response> {
  const response = await answer(request);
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
