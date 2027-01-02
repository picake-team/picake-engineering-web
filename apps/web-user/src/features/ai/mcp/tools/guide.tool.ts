import * as z from "zod";
import {
  ORDERING_GUIDE,
  SERVICE_SUMMARY,
} from "@/apps/web-user/features/ai/constants/service-guide.constant";
import { defineTool } from "@/apps/web-user/features/ai/mcp/define-tool";

export const getOrderingGuide = defineTool({
  name: "get_ordering_guide",
  title: "픽케이크 안내와 주문 방법",
  description:
    "Explains Picake(픽케이크), a Korean service for custom cakes: what it does, its two ways to order (price quote and direct booking) step by step, pickup, payment, cancellation and refund rules, and how cake shop owners can join. Use it when the user asks what Picake is or how ordering works.",
  input: z.object({}),
  run: () => `# 픽케이크(Picake)\n${SERVICE_SUMMARY}\n\n${ORDERING_GUIDE}`,
});
