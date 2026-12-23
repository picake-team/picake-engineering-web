import { useEffect, useRef } from "react";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";

const STATE_KEY = "picakeSearchDepth";

/** 지금 보는 검색 화면이 들어온 뒤 몇 번째로 찾은 것인지(들어온 화면이 0) */
let searchDepth = 0;

/**
 * 검색 화면 "닫기"가 몇 칸을 나가야 하는지 센다. 새로 찾을 때마다 방문 기록이 한 칸씩 쌓여(뒤로 가면 앞 검색어)
 * 한 칸만 뒤로 가면 찾은 횟수만큼 눌러야 나갔다(12-23 — 결과에서 "닫기"를 누른 바깥 손님 14명, 기획 SC-02 "닫기로 나간다").
 * 센 값은 그 칸의 방문 기록에 적어 둬 상품을 보고 돌아와도 맞는다.
 */
export function useSearchDepth(address: string) {
  const enteredRef = useRef(false);
  const poppedRef = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      poppedRef.current = true;
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      enteredRef.current = false;
    };
  }, []);

  useEffect(() => {
    // 들어왔거나 뒤로·앞으로 온 칸은 적어 둔 값, 이 화면에서 새로 찾은 칸은 하나 더
    const isNewSearch = enteredRef.current && !poppedRef.current;
    searchDepth = isNewSearch ? searchDepth + 1 : Number(window.history.state?.[STATE_KEY]) || 0;
    enteredRef.current = true;
    poppedRef.current = false;
    window.history.replaceState({ ...window.history.state, [STATE_KEY]: searchDepth }, "");
  }, [address]);
}

/** 검색을 열기 전 화면으로 나간다. 검색 화면으로 바로 들어와 돌아갈 곳이 없으면 홈으로 */
export function closeSearch(router: { replace: (href: string) => void }) {
  // 느린 휴대폰에서 두 번 누르면, 이미 나간 뒤라 더 뒤로 가지 않게
  if (window.location.pathname !== PATHS.SEARCH) return;
  const steps = searchDepth + 1;
  if (window.history.length > steps) window.history.go(-steps);
  else router.replace(PATHS.HOME);
}
