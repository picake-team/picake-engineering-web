import type { McpServer } from "@modelcontextprotocol/server";
import type * as z from "zod";
import type { AiLinks } from "@/apps/web-user/features/ai/utils/ai-link.util";

/** 도구 하나를 부르는 일을 감싼다(한도·오류·이용 기록, mcp-server) */
export type RunTool = (
  name: string,
  run: () => Promise<string> | string,
) => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>;

interface ToolSpec<Input extends z.ZodObject> {
  name: string;
  title: string;
  /** AI가 언제 부를지 정하는 글. 영어로, 서비스 이름은 "Picake(픽케이크)"로 쓴다(카카오 PlayMCP 기준) */
  description: string;
  input: Input;
  /** 손님에게 옮길 글(한국어 마크다운) */
  run: (input: z.output<Input>, links: AiLinks) => Promise<string> | string;
}

/**
 * AI가 부르는 도구. 모두 읽기만 한다 — 링크를 만드는 도구도 주소를 돌려줄 뿐 아무것도 보내거나 저장하지 않는다.
 * 그래서 다섯 표시(annotations)가 모두 같다(Claude·ChatGPT·PlayMCP가 등록할 때 모두 적으라고 한다)
 */
export function defineTool<Input extends z.ZodObject>(spec: ToolSpec<Input>) {
  const { name, title, description, input, run } = spec;
  return (server: McpServer, links: AiLinks, runTool: RunTool) => {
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
      },
      (args) => runTool(name, () => run(args as z.output<Input>, links)),
    );
  };
}
