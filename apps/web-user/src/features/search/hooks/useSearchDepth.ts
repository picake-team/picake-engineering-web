import { useEffect, useRef } from "react";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";

const STATE_KEY = "picakeSearch";

/** 방문 기록 한 칸에 적어 두는 값 */
interface SearchEntry {
  /** 검색 화면에 들어온 뒤 몇 번째로 찾은 것인지(들어온 칸이 0) */
  depth: number;
  /** 새 탭·공유 링크로 검색 화면부터 열려 그 앞에 돌아갈 곳이 없는지 */
  noWayBack: boolean;
}

const readEntry = (): SearchEntry | undefined => window.history.state?.[STATE_KEY];
/**
 * 뒤로·앞으로 온 순간 그 칸에 적혀 있던 값. 상품 화면을 새로고침한 뒤 돌아오면 Next가 검색 화면을 다시 받으며
 * 그 칸의 state를 새로 덮어, 화면이 그려질 때는 값이 사라져 있다(server-patch-reducer)
 */
let arrived: { href: string; entry?: SearchEntry } | null = null;
if (typeof window !== "undefined") {
  window.addEventListener(
    "popstate",
    (e) => {
      arrived = { href: window.location.href, entry: e.state?.[STATE_KEY] };
    },
    { capture: true },
  );
}

const firstEntry = (): SearchEntry => ({ depth: 0, noWayBack: window.history.length === 1 });

/**
 * 검색 화면 "닫기"가 몇 칸을 나가야 하는지 센다. 새로 찾을 때마다 방문 기록이 한 칸씩 쌓여(뒤로 가면 앞 검색어)
 * 한 칸만 뒤로 가면 찾은 횟수만큼 눌러야 나갔다(12-23 — 결과에서 "닫기"를 누른 바깥 손님 14명, 기획 SC-02 "닫기로 나간다").
 *
 * 센 값은 그 칸의 방문 기록(history.state)에 적는다. 새로 찾은 칸은 Next가 새 state로 만들어 값이 없고, 뒤로·앞으로·
 * 상품을 보고 돌아온 칸에는 남아 있다 — popstate로 가르면 화면이 먼저 그려져 뒤로 온 칸을 새 칸으로 셌다(12-24 검토)
 */
export function useSearchDepth(address: string) {
  const lastRef = useRef<SearchEntry | null>(null);

  useEffect(() => {
    const last = lastRef.current;
    const kept = arrived?.href === window.location.href ? arrived.entry : undefined;
    arrived = null;
    const entry = readEntry() ?? kept ?? (last ? { ...last, depth: last.depth + 1 } : firstEntry());
    lastRef.current = entry;
    window.history.replaceState({ ...window.history.state, [STATE_KEY]: entry }, "");
  }, [address]);
}

/** 검색을 열기 전 화면으로 나간다. 검색 화면으로 바로 들어와 돌아갈 곳이 없으면 홈으로 */
export function closeSearch(router: { replace: (href: string) => void }) {
  // 느린 휴대폰에서 두 번 누르면, 이미 나간 뒤라 더 뒤로 가지 않게
  if (window.location.pathname !== PATHS.SEARCH) return;
  const { depth, noWayBack } = readEntry() ?? firstEntry();
  if (noWayBack) router.replace(PATHS.HOME);
  else window.history.go(-(depth + 1));
}
