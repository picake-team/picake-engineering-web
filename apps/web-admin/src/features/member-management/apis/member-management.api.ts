import { adminClient } from "@/apps/web-admin/common/config/axios.config";
import type {
  MemberConsumerItemResponseDto,
  MemberConsumerListQueryDto,
  MemberConsumerListResponseDto,
  MemberSellerActiveResponseDto,
  MemberSellerListQueryDto,
  MemberSellerListResponseDto,
  SellerOpenOrdersResponseDto,
  UpdateMemberActiveRequestDto,
} from "@/apps/web-admin/features/member-management/types/member-management.dto";

export const memberManagementApi = {
  // 구매자 목록 조회
  getConsumers: async (
    params?: MemberConsumerListQueryDto,
  ): Promise<MemberConsumerListResponseDto> => {
    const response = await adminClient.get("/member-management/consumers", { params });
    return response.data.data;
  },

  // 구매자 계정 활성/비활성 변경
  updateConsumerActive: async (
    consumerId: string,
    dto: UpdateMemberActiveRequestDto,
  ): Promise<MemberConsumerItemResponseDto> => {
    const response = await adminClient.patch(
      `/member-management/consumers/${consumerId}/active`,
      dto,
    );
    return response.data.data;
  },

  // 판매자 목록 조회
  getSellers: async (params?: MemberSellerListQueryDto): Promise<MemberSellerListResponseDto> => {
    const response = await adminClient.get("/member-management/sellers", { params });
    return response.data.data;
  },

  // 판매자의 진행 중 예약 수 (비활성 처리하기 전에 보여 줌)
  getSellerOpenOrders: async (sellerId: string): Promise<SellerOpenOrdersResponseDto> => {
    const response = await adminClient.get(`/member-management/sellers/${sellerId}/open-orders`);
    return response.data.data;
  },

  // 판매자 계정 활성/비활성 변경
  updateSellerActive: async (
    sellerId: string,
    dto: UpdateMemberActiveRequestDto,
  ): Promise<MemberSellerActiveResponseDto> => {
    const response = await adminClient.patch(`/member-management/sellers/${sellerId}/active`, dto);
    return response.data.data;
  },

  // 모든 기기 로그인 끊기
  endLogins: async (kind: "consumers" | "sellers", id: string): Promise<void> => {
    await adminClient.post(`/member-management/${kind}/${id}/end-logins`);
  },
};
