import { consumerClient } from "@/apps/web-user/common/config/axios.config";
import { PaginationMeta } from "@/apps/web-user/common/types/api.type";
import { Product } from "@/apps/web-user/features/product/types/product.type";

/** 최근 본 상품 하나 — 상품 + 손님이 마지막으로 본 시각(서버 12-23부터. 예전 응답에는 없음) */
export type RecentProduct = Product & { viewedAt?: string };

export interface RecentProductsResponse {
  data: RecentProduct[];
  meta: PaginationMeta;
}

export const recentApi = {
  getRecentProducts: async (params: {
    page: number;
    limit: number;
  }): Promise<RecentProductsResponse> => {
    const response = await consumerClient.get("/mypage/recent/products", { params });
    return response.data.data;
  },
};
