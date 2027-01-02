import { sellerClient } from "@/apps/web-seller/common/config/axios.config";
import type {
  AiConnectionListDto,
  AiConnectPreviewDto,
  AiConnectRequestDto,
} from "@/apps/web-seller/features/ai/types/ai-connection.dto";

/** 사장님 계정에 연결한 AI(기획 I-110) */
export const aiConnectionApi = {
  getConnections: async (): Promise<AiConnectionListDto> => {
    const response = await sellerClient.get("/ai-connections");
    return response.data.data;
  },
  disconnect: async (app: string): Promise<AiConnectionListDto> => {
    const response = await sellerClient.delete(`/ai-connections/${app}`);
    return response.data.data;
  },
  preview: async (request: AiConnectRequestDto): Promise<AiConnectPreviewDto> => {
    const response = await sellerClient.post("/ai-connections/preview", request);
    return response.data.data;
  },
  approve: async (request: AiConnectRequestDto): Promise<{ redirectUrl: string }> => {
    const response = await sellerClient.post("/ai-connections/approve", request);
    return response.data.data;
  },
};
