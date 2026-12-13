import { consumerClient } from "@/apps/web-user/common/config/axios.config";
import type { SearchTrends } from "@/apps/web-user/features/search-trend/types/search-trend.type";

export const searchTrendApi = {
  // 요즘 뜨는 검색어(1~10위)
  getSearchTrends: async (): Promise<SearchTrends> => {
    const response = await consumerClient.get("/search-trends");
    return response.data.data;
  },
};
