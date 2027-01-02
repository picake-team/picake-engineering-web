import type { ToolAnnotations } from "@modelcontextprotocol/server";
import { getConsumerApiOrigin } from "@/apps/web-user/common/utils/server-api.util";

/**
 * 로그인해야 하는 도구(내 예약·견적·채팅)는 backend가 돌린다(기획 I-110, `/v1/ai/consumer/mcp`).
 * AI에는 picakes.com/mcp 하나만 보이게, 목록을 받아 오고 부른 것을 넘긴다
 */
const PATH = "/v1/ai/consumer";
const LIST_CACHE_SECONDS = 300;
const LIST_TIMEOUT_MS = 3000;
/** 견적을 보낼 때는 디자인 사진을 옮기느라 몇 초 걸린다. 함수 한도(app/mcp/route.ts 30초)보다 짧게 */
const CALL_TIMEOUT_MS = 25_000;

const PASSED_REQUEST_HEADERS = ["authorization", "accept", "content-type", "user-agent"];
const PASSED_RESPONSE_HEADERS = ["content-type", "www-authenticate", "cache-control"];

export interface LoginTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: ToolAnnotations;
  _meta: Record<string, unknown>;
}

/** 서버가 답하지 않으면 빈 목록 — 로그인 없이 쓰는 도구는 그대로 쓴다 */
export async function getLoginTools(): Promise<LoginTool[]> {
  const origin = getConsumerApiOrigin();
  if (!origin) return [];
  try {
    const response = await fetch(`${origin}${PATH}/tools`, {
      next: { revalidate: LIST_CACHE_SECONDS },
      signal: AbortSignal.timeout(LIST_TIMEOUT_MS),
    });
    return response.ok ? ((await response.json()) as { tools: LoginTool[] }).tools : [];
  } catch {
    return [];
  }
}

const pick = (headers: Headers, isPassed: (name: string) => boolean) =>
  new Headers([...headers].filter(([name]) => isPassed(name) || name.startsWith("mcp-")));

/** 부른 것을 그대로 넘기고 답도 그대로 돌려준다(연결이 필요하다는 401까지) */
export async function passToServer(request: Request, message: unknown): Promise<Response> {
  const response = await fetch(`${getConsumerApiOrigin()}${PATH}/mcp`, {
    method: "POST",
    headers: pick(request.headers, (name) => PASSED_REQUEST_HEADERS.includes(name)),
    body: JSON.stringify(message),
    cache: "no-store",
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  });
  return new Response(await response.text(), {
    status: response.status,
    headers: pick(response.headers, (name) => PASSED_RESPONSE_HEADERS.includes(name)),
  });
}
