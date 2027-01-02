import type { McpServer } from "@modelcontextprotocol/server";
import type * as z from "zod";
import type { AiLinks } from "@/apps/web-user/features/ai/utils/ai-link.util";

/** 도구 하나를 부르는 일을 감싼다(한도·오류·이용 기록, mcp-server) */
export type RunTool = (
  name: string,
  run: () => Promise<string> | string,
) => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>;

interface ToolText<Input extends z.ZodObject> {
  name: string;
  title: string;
  /** AI가 언제 부를지 정하는 글. 영어로, 서비스 이름은 "Picake(픽케이크)"로 쓴다(카카오 PlayMCP 기준) */
  description: string;
  input: Input;
}

interface ToolSpec<Input extends z.ZodObject> extends ToolText<Input> {
  /** 손님에게 옮길 글(한국어 마크다운) */
  run: (input: z.output<Input>, links: AiLinks) => Promise<string> | string;
}

/**
 * 로그인 없이 부르는 도구. 모두 읽기만 한다 — 링크를 만드는 도구도 주소를 돌려줄 뿐 아무것도 보내거나 저장하지 않는다.
 * 그래서 다섯 표시(annotations)가 모두 같다(Claude·ChatGPT·PlayMCP가 등록할 때 모두 적으라고 한다)
 */
export function defineTool<Input extends z.ZodObject>(spec: ToolSpec<Input>) {
  const { name, title, description, input, run } = spec;
  const register = (server: McpServer, links: AiLinks, runTool: RunTool) => {
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema: input as z.ZodObject,
        annotations: {
          title,
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        _meta: { securitySchemes: [{ type: "noauth" }] },
      },
      (args) => runTool(name, () => run(args as z.output<Input>, links)),
    );
  };
  return { name, register };
}

interface SendToolSpec<Input extends z.ZodObject> extends ToolText<Input> {
  /** 링크에 채운 내용 → backend의 같은 이름 도구가 받는 값. 보낼 수 없으면 까닭을 AiToolError로 */
  prepare: (input: z.output<Input>) => Promise<Record<string, unknown>>;
}

/**
 * 손님 계정으로 보내는 도구(로그인 필요). 보낼 내용은 채워진 링크로만 받는다 — 손님이 링크에서 본 것과 보내는 것이 같게.
 * 링크를 읽는 것은 화면과 같은 이 앱의 코드가 하고, 보내는 것은 backend가 한다(login-call)
 */
export function defineSendTool<Input extends z.ZodObject>(spec: SendToolSpec<Input>) {
  const { name, title, description, input, prepare } = spec;
  return {
    name,
    title,
    description,
    input: input as z.ZodObject,
    // 다른 사람(가게)에게 보낸다. 표시는 backend의 다른 로그인 도구(AI_EFFECT.SEND·loginMeta)와 같게
    annotations: {
      title,
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    _meta: { securitySchemes: [{ type: "oauth2", scopes: ["consumer"] }] },
    prepare: (args: unknown) => prepare(args as z.output<Input>),
  };
}
