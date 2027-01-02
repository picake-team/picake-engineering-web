import { consumerClient } from "@/apps/web-user/common/config/axios.config";
import type {
  AiConnectionList,
  AiConnectPreview,
  AiConnectRequest,
} from "@/apps/web-user/features/ai/types/ai-connection.type";

/** 손님 계정에 연결한 AI(기획 I-110) */
export const aiConnectionApi = {
  getConnections: async (): Promise<AiConnectionList> => {
    const response = await consumerClient.get("/ai-connections");
    return response.data.data;
  },
  disconnect: async (app: string): Promise<AiConnectionList> => {
    const response = await consumerClient.delete(`/ai-connections/${app}`);
    return response.data.data;
  },
  preview: async (request: AiConnectRequest): Promise<AiConnectPreview> => {
    const response = await consumerClient.post("/ai-connections/preview", request);
    return response.data.data;
  },
  approve: async (request: AiConnectRequest): Promise<{ redirectUrl: string }> => {
    const response = await consumerClient.post("/ai-connections/approve", request);
    return response.data.data;
  },
};
