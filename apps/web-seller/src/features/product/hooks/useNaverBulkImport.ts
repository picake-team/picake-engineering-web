/**
 * 네이버 상품 여러 개를 하나씩 차례로 만든다(사진 옮기기 → 상품 등록). 모두 숨김으로 만들고, 실패한 것은 이유와 함께 남긴다.
 * 중간에 나가면 만들던 것까지만 만들고 멈춘다. 다시 오면 이미 만든 것은 목록에서 고를 수 없어 두 번 만들어지지 않는다.
 */
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { productApi } from "@/apps/web-seller/features/product/apis/product.api";
import { productNaverApi } from "@/apps/web-seller/features/product/apis/product-naver.api";
import { productQueryKeys } from "@/apps/web-seller/features/product/constants/productQueryKeys.constant";
import { EnableStatus } from "@/apps/web-seller/features/product/types/product.dto";
import type { NaverProductListItemDto } from "@/apps/web-seller/features/product/types/product-naver.dto";
import {
  toBulkCreateRequest,
  type BulkCommonValues,
} from "@/apps/web-seller/features/product/utils/naver-bulk-import.util";
import getApiMessage from "@/apps/web-seller/common/utils/getApiMessage";

export interface BulkOutcome {
  item: NaverProductListItemDto;
  productId?: string;
  error?: string;
}

export interface BulkProgress {
  /** 지금 몇 번째(1부터) */
  order: number;
  total: number;
  name: string;
}

export function useNaverBulkImport(storeId: string) {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<BulkProgress | null>(null);
  const [outcomes, setOutcomes] = useState<BulkOutcome[]>([]);
  const [showing, setShowing] = useState(false);
  const stopped = useRef(false);
  useEffect(
    () => () => {
      stopped.current = true;
    },
    [],
  );

  const importOne = async (
    item: NaverProductListItemDto,
    common: BulkCommonValues,
  ): Promise<BulkOutcome> => {
    try {
      const { urls } = await productNaverApi.importNaverImages(storeId, item.itemKey, [0]);
      const { id } = await productApi.createProduct(
        toBulkCreateRequest({ storeId, item, images: urls, common }),
      );
      return { item, productId: id };
    } catch (error) {
      return { item, error: getApiMessage.error(error) };
    }
  };

  const run = async (items: NaverProductListItemDto[], common: BulkCommonValues) => {
    stopped.current = false;
    for (let i = 0; i < items.length && !stopped.current; i += 1) {
      const item = items[i];
      setProgress({ order: i + 1, total: items.length, name: item.name });
      const outcome = await importOne(item, common);
      // 다시 시도한 것은 앞 결과를 바꿔 쓴다
      setOutcomes((prev) => [...prev.filter((o) => o.item.itemKey !== item.itemKey), outcome]);
    }
    setProgress(null);
    await queryClient.invalidateQueries({ queryKey: productQueryKeys.all });
  };

  /** 만든 상품을 모두 손님에게 보이기. 하나라도 안 되면 false */
  const showAll = async (): Promise<boolean> => {
    setShowing(true);
    let ok = true;
    for (const { productId } of outcomes) {
      if (!productId) continue;
      try {
        await productApi.updateProduct(productId, { visibilityStatus: EnableStatus.ENABLE });
      } catch {
        ok = false;
      }
    }
    await queryClient.invalidateQueries({ queryKey: productQueryKeys.all });
    setShowing(false);
    return ok;
  };

  return {
    progress,
    created: outcomes.filter((o) => o.productId),
    failed: outcomes.filter((o) => o.error),
    run,
    stop: () => {
      stopped.current = true;
    },
    showAll,
    showing,
  };
}
