import { useQuery } from "@tanstack/react-query";
import { useQueryErrorAlert } from "@/apps/web-user/common/hooks/useQueryErrorAlert";
import { reviewApi } from "@/apps/web-user/features/review/apis/review.api";
import { reviewQueryKeys } from "@/apps/web-user/features/review/constants/reviewQueryKeys.constant";
import {
  ReviewListResponse,
  ReviewSortBy,
} from "@/apps/web-user/features/review/types/review.type";

interface UseProductReviewsParams {
  productId: string;
  page?: number;
  limit?: number;
  sortBy?: ReviewSortBy;
  /** 곁들여 쓰는 곳(상품 화면의 후기 수)은 못 불러와도 오류 창을 띄우지 않는다 */
  silentError?: boolean;
}

export function useProductReviews({
  productId,
  page = 1,
  limit = 20,
  sortBy = ReviewSortBy.LATEST,
  silentError = false,
}: UseProductReviewsParams) {
  const query = useQuery<ReviewListResponse>({
    queryKey: reviewQueryKeys.productReviews(productId, page, limit, sortBy),
    queryFn: () => reviewApi.getProductReviews({ productId, page, limit, sortBy }),
    enabled: !!productId,
  });

  useQueryErrorAlert(silentError ? { isError: false, error: null } : query);

  return query;
}
