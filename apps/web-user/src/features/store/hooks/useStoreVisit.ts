import { useEffect } from "react";
import { useAuthHasHydrated } from "@/apps/web-user/common/store/auth.store";
import type { ProductEntryPoint } from "@/apps/web-user/common/types/analytics.type";
import { getPreviousAppPath, noteAppPath } from "@/apps/web-user/common/utils/app-path-trail.util";
import {
  recordStoreVisit,
  resolveVisitSource,
} from "@/apps/web-user/features/store/utils/store-visit.util";

/**
 * 스토어·상품 화면이 열리면 사장님 통계에 남긴다(기획 I-119). 상품 화면은 상품을 불러와 스토어를 안 뒤에 남긴다.
 * 사장님 본인인지 서버가 견주게, 저장해 둔 로그인을 읽은 뒤에 보낸다.
 */
export function useStoreVisit(
  storeId: string | undefined,
  product?: { id: string; entryPoint: ProductEntryPoint },
) {
  const authHydrated = useAuthHasHydrated();
  const productId = product?.id;
  const entryPoint = product?.entryPoint;
  useEffect(() => {
    if (!storeId || !authHydrated) return;
    noteAppPath(window.location.pathname);
    recordStoreVisit(storeId, {
      kind: productId ? "PRODUCT_VIEW" : "STORE_VIEW",
      productId,
      source: resolveVisitSource({
        search: window.location.search,
        previousPath: getPreviousAppPath(),
        entryPoint,
        referrer: document.referrer,
      }),
    });
  }, [storeId, authHydrated, productId, entryPoint]);
}
