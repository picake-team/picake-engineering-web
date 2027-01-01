import { sellerClient } from "@/apps/web-seller/common/config/axios.config";
import type {
  ImportNaverImagesResponseDto,
  NaverProductDetailResponseDto,
  NaverProductListResponseDto,
  ProductDescriptionDraftRequestDto,
  ProductDescriptionDraftResponseDto,
  ProductNaverLinkResponseDto,
} from "@/apps/web-seller/features/product/types/product-naver.dto";

/** 네이버 상품 가져오기·연결, 상세설명 AI 초안 (I-43) */
export const productNaverApi = {
  // 연결한 네이버 매장의 상품 목록
  getNaverProducts: async (storeId: string): Promise<NaverProductListResponseDto> => {
    const response = await sellerClient.get(`/store/${storeId}/naver-products`);
    return response.data.data;
  },
  // 네이버 상품 1개의 등록 제안값
  getNaverProductDetail: async (
    storeId: string,
    itemKey: string,
  ): Promise<NaverProductDetailResponseDto> => {
    const response = await sellerClient.get(
      `/store/${storeId}/naver-products/${encodeURIComponent(itemKey)}`,
    );
    return response.data.data;
  },
  // 고른 네이버 사진을 Picake에 올리기 (사진 순번으로)
  importNaverImages: async (
    storeId: string,
    itemKey: string,
    indexes: number[],
  ): Promise<ImportNaverImagesResponseDto> => {
    // 서버가 사진을 하나씩 받아 줄여 올린다(장당 최대 10초) — 기본 10초면 다 올라가도 화면이 끊고 채우기를 멈췄다(12-22 검토)
    const response = await sellerClient.post(
      `/store/${storeId}/naver-products/${encodeURIComponent(itemKey)}/images`,
      { indexes },
      { timeout: 60_000 },
    );
    return response.data.data;
  },
  // 스마트스토어 파일에 적힌 사진을 Picake에 올리기 (주소로, 네이버 매장을 연결하지 않아도 됨)
  importSmartstoreFileImages: async (
    storeId: string,
    imageUrls: string[],
  ): Promise<ImportNaverImagesResponseDto> => {
    const response = await sellerClient.post(
      `/store/${storeId}/smartstore-file/images`,
      { imageUrls },
      { timeout: 60_000 },
    );
    return response.data.data;
  },
  // 상품을 네이버 예약 상품과 연결
  linkNaverItem: async (
    productId: string,
    bizItemId: string,
  ): Promise<ProductNaverLinkResponseDto> => {
    const response = await sellerClient.put(`/products/${productId}/naver-item`, { bizItemId });
    return response.data.data;
  },
  // 상품의 네이버 연결 끊기
  unlinkNaverItem: async (productId: string): Promise<ProductNaverLinkResponseDto> => {
    const response = await sellerClient.delete(`/products/${productId}/naver-item`);
    return response.data.data;
  },
  // 상품 상세설명 AI 초안
  createDescriptionDraft: async (
    storeId: string,
    request: ProductDescriptionDraftRequestDto,
  ): Promise<ProductDescriptionDraftResponseDto> => {
    // 기본 10초는 초안을 만드는 시간보다 짧다 — 서버 마감(40초)보다 조금 길게(11-18 검토)
    const response = await sellerClient.post(
      `/store/${storeId}/products/description-draft`,
      request,
      { timeout: 45_000 },
    );
    return response.data.data;
  },
};
