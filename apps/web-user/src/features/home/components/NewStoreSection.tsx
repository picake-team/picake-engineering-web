"use client";

import { useMemo } from "react";
import Link from "next/link";
import { DragScrollRow } from "@/apps/web-user/common/components/lists/DragScrollRow";
import { FadeInImage } from "@/apps/web-user/common/components/motion/FadeInImage";
import { Icon } from "@/apps/web-user/common/components/icons";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { cn } from "@/apps/web-user/common/lib/utils";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { SectionTitle } from "@/apps/web-user/features/home/components/HomeParts";
import {
  StoreLogo,
  storeSummary,
} from "@/apps/web-user/features/store/components/cards/StoreRowCard";
import { useNewestStores } from "@/apps/web-user/features/store/hooks/queries/useNewestStores";
import type { StoreInfo, StoreListResponse } from "@/apps/web-user/features/store/types/store.type";
import { pickNewStores } from "@/apps/web-user/features/store/utils/new-store.util";

/** 가게 카드: 케이크 사진 세 장(왼쪽 큰 것 하나 + 오른쪽 작은 것 둘) 아래에 로고 · 이름 · 동네 */
function NewStoreCard({ store, className }: { store: StoreInfo; className?: string }) {
  const [main, ...rest] = store.productRepresentativeImages.slice(0, 3);
  const photo = (url: string, sizes: string) => (
    <span className="relative block overflow-hidden bg-gray-50">
      <FadeInImage src={url} alt="" fill sizes={sizes} draggable={false} className="object-cover" />
    </span>
  );
  return (
    <Link
      href={PATHS.STORE.DETAIL(store.id)}
      draggable={false}
      onClick={() => trackEvent("engage_home_new_store", { store_id: store.id })}
      className={cn("press block overflow-hidden rounded-2xl bg-white", className)}
    >
      <span className="grid aspect-[3/2] grid-cols-[2fr_1fr] gap-[2px]">
        {photo(main.imageUrl, "420px")}
        <span className="grid grid-rows-2 gap-[2px]">
          {rest.map((p) => (
            <span key={p.productId} className="contents">
              {photo(p.imageUrl, "210px")}
            </span>
          ))}
        </span>
      </span>
      <span className="flex items-center gap-3 py-[14px] pl-4 pr-3">
        <StoreLogo store={store} size={44} />
        <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
          <span className="truncate text-base font-bold text-gray-900">{store.name}</span>
          <span className="truncate text-2sm text-gray-500">{storeSummary(store)}</span>
        </span>
        <Icon name="arrow" width={20} height={20} className="shrink-0 rotate-90 text-gray-400" />
      </span>
    </Link>
  );
}

/**
 * 홈 "새로 들어온 가게"(2027-01-02): 만든 지 90일 안, 케이크 사진 세 장부터. 90일이 모두 지나도 가장 최근 한 곳은 남는다(pickNewStores).
 * 한 곳이면 화면 폭 카드 하나, 여러 곳이면 옆으로 넘긴다. 보일 가게가 아예 없을 때만 칸을 그리지 않는다.
 * 고른 동네로 거르지 않는다 — 가게가 몇 곳뿐인 동안은 어느 동네를 보든 새 가게를 알린다(동네 이름을 같이 보인다)
 */
export function NewStoreSection({
  initialStores,
  className,
}: {
  initialStores?: StoreListResponse | null;
  className?: string;
}) {
  const { data } = useNewestStores(initialStores);
  const stores = useMemo(() => pickNewStores(data?.data ?? []), [data]);
  if (stores.length === 0) return null;
  return (
    <section className={className}>
      <SectionTitle title="새로 들어온 가게" />
      {stores.length === 1 ? (
        <div className="px-5">
          <NewStoreCard store={stores[0]} className="shadow-[0_6px_18px_rgba(0,0,0,0.12)]" />
        </div>
      ) : (
        // 나란히 놓이면 그림자끼리 겹쳐 카드 사이가 회색 띠로 보여서 가는 테두리로
        <DragScrollRow className="snap-x snap-mandatory scroll-px-5 gap-[12px] px-5">
          {stores.map((store) => (
            <NewStoreCard
              key={store.id}
              store={store}
              className="w-[280px] shrink-0 snap-start border border-gray-100"
            />
          ))}
        </DragScrollRow>
      )}
    </section>
  );
}
