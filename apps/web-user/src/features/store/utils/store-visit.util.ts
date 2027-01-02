import type { ProductEntryPoint } from "@/apps/web-user/common/types/analytics.type";
import { isSyntheticBrowser } from "@/apps/web-user/common/utils/synthetic-traffic.util";
import { storeApi } from "@/apps/web-user/features/store/apis/store.api";
import type {
  StoreVisitSource,
  StoreVisitInput,
} from "@/apps/web-user/features/store/types/store-visit.type";
import {
  getLinkVisitorKey,
  isStoreLinkSearch,
} from "@/apps/web-user/features/store/utils/store-link.util";

/**
 * 사장님 통계(기획 I-119): 손님이 스토어·상품을 보거나 예약·견적·문의를 누른 것을 서버에 남긴다.
 * 기기 임의 값(링크 효과와 같은 것)만 보내고, 사장님 본인·검색 로봇은 서버가 세지 않는다.
 */

/** 서버가 같은 일을 한 번으로 세는 칸(30분). 같은 칸에서는 다시 보내지 않는다 */
const VISIT_SLOT_MS = 30 * 60 * 1000;

/**
 * 이 브라우저에서 사장님 화면으로 관리하는 스토어 id 목록(쉼표). 사장님 웹이 picakes.com에 함께 쓰는 쿠키로 남긴다.
 * 사장님이 로그인하지 않고 자기 스토어를 봐도 손님으로 세지 않으려고 본다. 사장님 웹 own-stores-cookie.util과 같은 이름
 */
const OWN_STORES_COOKIE = "picake_own_stores";

export function isOwnStoreBrowser(storeId: string, cookie: string): boolean {
  const saved = cookie
    .split(";")
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${OWN_STORES_COOKIE}=`));
  if (!saved) return false;
  return decodeURIComponent(saved.slice(OWN_STORES_COOKIE.length + 1))
    .split(",")
    .includes(storeId);
}

/** 네이버·구글·다음 같은 검색 사이트에서 눌러 들어왔는지. 구글은 로그인 화면(accounts)이 아니라 검색 주소만 */
function isSearchSiteReferrer(referrer: string): boolean {
  if (referrer.startsWith("android-app://com.google.android.googlequicksearchbox")) return true;
  try {
    const host = new URL(referrer).hostname;
    return (
      /^(m\.)?search\./.test(host) ||
      /^(www\.)?google\.[a-z.]+$/.test(host) ||
      /^(www\.)?(bing\.com|duckduckgo\.com)$/.test(host)
    );
  } catch {
    return false;
  }
}

/** 앞 화면이 뜻하는 곳. 스토어·상품 사이를 오가거나 로그인을 다녀온 것은 새로 온 것이 아니라 비운다 */
function sourceOfAppPath(pathname: string): StoreVisitSource | undefined {
  const under = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
  if (under("/store") || under("/product") || under("/auth")) return undefined;
  if (pathname === "/") return "HOME";
  if (under("/search")) return "SEARCH";
  if (under("/map")) return "MAP";
  if (under("/saved") || under("/mypage/saved") || under("/mypage/recent")) return "SAVED";
  return "OTHER";
}

/** 상품 주소에 목록이 붙인 표시(entry_point). 앞 화면을 모를 때(새 탭·새로고침) 본다 */
const SOURCE_BY_ENTRY_POINT: Partial<Record<ProductEntryPoint, StoreVisitSource>> = {
  home: "HOME",
  search: "SEARCH",
  category: "SEARCH",
  map: "MAP",
  saved: "SAVED",
  recent: "SAVED",
};

/** 스토어·상품 화면으로 어디서 왔는지 */
export function resolveVisitSource({
  search,
  previousPath,
  entryPoint,
  referrer,
}: {
  /** 지금 주소의 ? 뒤 */
  search: string;
  /** 손님 웹 안의 바로 앞 화면. 처음 연 화면이면 null */
  previousPath: string | null;
  entryPoint?: ProductEntryPoint;
  referrer: string;
}): StoreVisitSource | undefined {
  if (isStoreLinkSearch(search)) return "LINK";
  if (previousPath !== null) return sourceOfAppPath(previousPath);
  if (isSearchSiteReferrer(referrer)) return "OUTSIDE_SEARCH";
  return (entryPoint && SOURCE_BY_ENTRY_POINT[entryPoint]) ?? "OTHER";
}

const sent = new Set<string>();

/** 남긴다. 실패해도 화면에는 아무것도 보이지 않고, 다음에 다시 하면 또 보낸다 */
export function recordStoreVisit(storeId: string, visit: StoreVisitInput): void {
  if (typeof window === "undefined" || isSyntheticBrowser()) return;
  const slot = Math.floor(Date.now() / VISIT_SLOT_MS);
  const key = [storeId, visit.kind, visit.productId, slot].join("|");
  if (sent.has(key)) return;
  sent.add(key);

  void storeApi
    .recordVisit(storeId, {
      ...visit,
      visitorKey: getLinkVisitorKey(),
      ...(isOwnStoreBrowser(storeId, document.cookie) ? { ownDevice: true } : {}),
    })
    .catch(() => sent.delete(key));
}
