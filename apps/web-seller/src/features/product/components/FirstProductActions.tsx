/**
 * 상품이 하나도 없을 때의 버튼: 상품 등록 + 네이버에 올린 상품 한꺼번에 가져오기(네이버 매장을 연결한 스토어만).
 * 휴대폰·PC 상품 목록 빈 화면이 같이 쓴다(2027-01-01).
 */
import { useNavigate } from "react-router-dom";
import { Button } from "@/apps/web-seller/common/ui/Button";
import { ROUTES } from "@/apps/web-seller/common/constants/route-paths.constant";
import { useStoreDetail } from "@/apps/web-seller/features/store/hooks/queries/useStoreQuery";

export function FirstProductActions({ storeId }: { storeId: string }) {
  const navigate = useNavigate();
  const { data: store } = useStoreDetail(storeId);
  return (
    <span className="flex flex-col items-stretch gap-2">
      <Button
        className="px-8"
        onClick={() => navigate(ROUTES.STORE_DETAIL_PRODUCTS_CREATE(storeId))}
      >
        상품 등록
      </Button>
      {store?.naverPlace ? (
        <Button
          variant="secondary"
          className="px-8"
          onClick={() => navigate(ROUTES.STORE_DETAIL_PRODUCTS_IMPORT(storeId))}
        >
          네이버에서 한꺼번에 가져오기
        </Button>
      ) : null}
    </span>
  );
}
