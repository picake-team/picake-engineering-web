import { readRequestBody } from "@modelcontextprotocol/server";
import { getLoginTools, passToServer } from "@/apps/web-user/features/ai/apis/login-tools.api";
import { SEND_TOOLS } from "@/apps/web-user/features/ai/mcp/tools/send.tool";
import { aiCallerOf } from "@/apps/web-user/features/ai/utils/ai-client.util";
import { isOverCallLimit } from "@/apps/web-user/features/ai/utils/call-limit.util";
import { recordToolCall } from "@/apps/web-user/features/ai/utils/record-tool-call.util";

interface ToolCall {
  method: "tools/call";
  params: { name: string; arguments?: unknown };
}

async function readToolCall(request: Request, maxBytes: number): Promise<ToolCall | null> {
  const body = await readRequestBody(request.clone(), maxBytes);
  if (body.tooLarge) return null;
  try {
    const message = JSON.parse(body.text) as Partial<ToolCall> | null;
    const isToolCall = message?.method === "tools/call" && typeof message.params?.name === "string";
    return isToolCall ? (message as ToolCall) : null;
  } catch {
    return null;
  }
}

/**
 * 로그인해야 하는 도구를 부른 요청이면 backend의 답을 준다(연결 창을 띄우는 401도 그대로).
 * 아니거나 넘길 것이 아니면 null — 그때는 이 앱의 MCP 서버가 답한다.
 * 보낼 수 없는 까닭(AiToolError)이나 서버 오류는 던진다
 */
export async function answerLoginCall(
  request: Request,
  maxBytes: number,
): Promise<Response | null> {
  if (request.method !== "POST") return null;
  const call = await readToolCall(request, maxBytes);
  if (!call) return null;

  const { name, arguments: input } = call.params;
  const sendTool = SEND_TOOLS.find((tool) => tool.name === name);
  if (!sendTool && !(await getLoginTools()).some((tool) => tool.name === name)) return null;

  const { client, address } = aiCallerOf(request);
  // 연결하지 않았으면 읽지 않고 넘긴다 — backend가 연결 창을 띄우는 답을 준다
  const isConnected = request.headers.has("authorization");
  let passed = input;
  if (isConnected && sendTool) {
    const args = sendTool.input.safeParse(input);
    // 한도를 넘었거나 입력이 틀렸다는 말은 이 앱의 MCP 서버가 같은 기준으로 확인해 알려 준다
    if (!args.success || isOverCallLimit(address)) return null;
    passed = await sendTool.prepare(args.data);
  }

  const message = { ...call, params: { ...call.params, arguments: passed } };
  const response = await passToServer(request, message);
  if (isConnected && response.status !== 401) {
    const isError = (await response.clone().text()).includes('"isError":true');
    recordToolCall({ tool: name, client, is_success: response.ok && !isError });
  }
  return response;
}
