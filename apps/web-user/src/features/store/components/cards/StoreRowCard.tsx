import Image from "next/image";
import Link from "next/link";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { Icon } from "@/apps/web-user/common/components/icons";
import { formatStoreArea } from "@/apps/web-user/common/utils/address.util";
import { smallPhotoUrl } from "@/apps/web-user/common/utils/photo-url.util";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

/** 가게의 "동네 · 케이크 n개". 상품이 없으면 동네만 */
export function storeSummary(store: StoreInfo): string {
  const count = store.productRepresentativeImages.length;
  return [
    formatStoreArea(store.roadAddress || store.address),
    count > 0 ? `케이크 ${count}개` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** 가게 로고(동그라미). 로고가 없으면 첫 케이크 사진 */
export function StoreLogo({ store, size }: { store: StoreInfo; size: number }) {
  const logo = store.logoImageUrl ?? store.productRepresentativeImages[0]?.imageUrl;
  return (
    <span
      className="block shrink-0 overflow-hidden rounded-full bg-gray-50"
      style={{ width: size, height: size }}
    >
      {logo && (
        <Image
          src={smallPhotoUrl(logo)}
          alt=""
          width={size}
          height={size}
          className="h-full w-full object-cover"
        />
      )}
    </span>
  );
}

/** 가게 한 줄: 로고 · 이름 · 동네 · 케이크 수. 누르면 가게 화면(검색한 말이 가게 이름일 때 결과 맨 위, 2027-01-02) */
export function StoreRowCard({ store, onClick }: { store: StoreInfo; onClick?: () => void }) {
  return (
    <Link
      href={PATHS.STORE.DETAIL(store.id)}
      onClick={onClick}
      className="press flex items-center gap-3 rounded-2xl border border-gray-100 bg-white py-3 pl-3 pr-4"
    >
      <StoreLogo store={store} size={48} />
      <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
        <span className="truncate text-base font-bold text-gray-900">{store.name}</span>
        <span className="truncate text-2sm text-gray-500">{storeSummary(store)}</span>
      </span>
      <Icon name="arrow" width={20} height={20} className="shrink-0 rotate-90 text-gray-400" />
    </Link>
  );
}
