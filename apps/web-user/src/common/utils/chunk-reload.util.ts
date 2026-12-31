/**
 * 화면 조각(나중에 받는 JS·CSS — 예약 창, 후기 사진 창, 지도)을 못 받았을 때. 사장님 웹(web-seller)과 같은 규칙이다.
 * - 새 버전이 배포되면 Vercel은 옛 조각 파일을 주지 않아(404), 화면을 켜 둔 채 그 창을 처음 열면 실패한다.
 *   화면 이동은 Next가 새 버전으로 통째로 다시 열지만, 화면 안에서 받는 창은 그렇지 않다.
 *   → 인터넷이 되면 한 번 새로고침해 새 버전으로 연다(10초 안에 또 실패하면 멈추고 오류 창).
 * - 인터넷이 끊겨서 못 받았으면 새로고침하지 않는다(브라우저·앱의 "연결 안 됨" 화면이 뜨므로).
 */

/** 조각을 못 받으면 내는 오류 — 브라우저와 상관없이 같다. 이름은 Turbopack(Next 16)도 webpack과 같고, 이 글은 webpack만 쓴다 */
const CHUNK_ERROR = /Loading (CSS )?chunk [\w-]+ failed/i;

const RELOAD_AT_KEY = "picake-user:chunk-reload-at";
const RELOAD_GUARD_MS = 10_000;

export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === "ChunkLoadError" || CHUNK_ERROR.test(error.message);
}

/** 방금(10초 안) 이 이유로 새로고침했으면 또 하지 않는다(무한 새로고침 막기) */
export function shouldReloadForChunk(now: number, lastReloadAt: number | null, online: boolean) {
  if (!online) return false;
  return lastReloadAt === null || now - lastReloadAt >= RELOAD_GUARD_MS;
}

function readLastReloadAt(): number | null {
  try {
    const v = sessionStorage.getItem(RELOAD_AT_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

/** 새로고침했으면 true */
export function reloadForChunkError(): boolean {
  const now = Date.now();
  if (!shouldReloadForChunk(now, readLastReloadAt(), navigator.onLine)) return false;
  try {
    sessionStorage.setItem(RELOAD_AT_KEY, String(now));
  } catch {
    // 저장이 막힌 브라우저는 "방금 했는지"를 알 수 없다 — 끝없이 새로고침할 수 있으니 하지 않고 오류 창을 보인다
    return false;
  }
  window.location.reload();
  return true;
}
