import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * 요소가 화면에 보이면 href 페이지를 미리 받아두는(prefetch) 훅.
 *
 * 상품 카드(CardLink)에 붙인다. 미리 받지 않으면 누른 뒤 서버 응답이 올 때까지 화면이 멈춰 있어
 * "눌렀는데 늦게 넘어가는" 체감이 생긴다. next/link의 기본 미리 받기는 뼈대까지만 받고 화면 200px 밖까지
 * 받아서, 카드가 실제로 보일 때 상품 화면까지 다 받는 이 훅을 쓴다.
 *
 * prefetch 캐시는 쿼리스트링까지 포함한 URL로 찾으므로, 실제 이동할 href를 그대로 넘겨야 한다.
 * (예: `/product/123?entry_point=home`으로 이동한다면 그 문자열 그대로)
 */
export function usePrefetchOnVisible<T extends Element>(href: string) {
  const ref = useRef<T>(null);
  const router = useRouter();

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      // full: 상품 화면까지 다 받아 둔다. Next 16부터 기본값은 뼈대(loading.tsx)까지만 받아, 누르면 서버를 다시 다녀온다
      router.prefetch(href, { kind: "full" });
      observer.disconnect();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [href, router]);

  return ref;
}
