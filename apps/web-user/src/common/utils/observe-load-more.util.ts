/** 다음 쪽 받기가 실패한 뒤 목록 끝이 계속 보이면 이만큼 쉬고 다시 부른다 */
export const LOAD_MORE_RETRY_MS = 5_000;

/**
 * 목록 끝(`el`)이 보이면 다음 쪽을 부른다. @returns 떼기
 *
 * 방금 실패했으면(`failed`) 곧바로 다시 부르지 않는다. 예전에는 실패 → 다시 지켜봄 → 아직 보임 → 또 부름이 쉬지 않고
 * 되풀이돼, 서버가 다시 켜지는 몇 초 동안 화면 하나가 초당 60번 요청하고 분당 한도(429)에 걸렸다(12-23 검토).
 * 5초 뒤 한 번 더 부르거나, 끝을 벗어났다 다시 내려오면 바로 부른다.
 */
export function observeLoadMore(
  el: Element,
  load: () => void,
  { failed, ...options }: { failed: boolean } & IntersectionObserverInit,
): () => void {
  let paused = failed;
  let visible = false;
  const observer = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (!visible) paused = false;
    else if (!paused) load();
  }, options);
  observer.observe(el);
  const timer = failed
    ? setTimeout(() => {
        paused = false;
        if (visible) load();
      }, LOAD_MORE_RETRY_MS)
    : null;
  return () => {
    observer.disconnect();
    if (timer) clearTimeout(timer);
  };
}
