import type { Socket } from "socket.io-client";

/** 출입증이 만료됨 — 다시 붙어도 같다. 숨은 탭은 다른 요청이 없어 만료를 모르므로 `onTokenExpired`로 로그인을 확인하게 한다 */
const TOKEN_EXPIRED_CODE = "TOKEN_EXPIRED";

/** 서버가 끊을 때 보낸 코드 중 다시 붙어도 소용없는 것(출입증이 없거나 계정이 없음) — 다시 로그인해야 한다 */
const NO_RETRY_CODES = new Set([
  "NO_TOKEN",
  "INVALID_TOKEN",
  "USER_NOT_FOUND",
  "ROLE_NOT_AUTHORIZED",
  TOKEN_EXPIRED_CODE,
]);

/** 서버가 끊은 뒤 다시 붙기까지 */
export const SERVER_DISCONNECT_RETRY_MS = 30_000;

/**
 * socket.io는 서버가 끊으면(`io server disconnect`) 스스로 다시 붙지 않는다. 서버는 점검 모드일 때와 접속 확인 중 오류(DB 등)가
 * 나면 끊는데, 그러면 켜 둔 탭은 새로고침할 때까지 실시간 알림이 끊겼다(점검을 끄고 서버를 다시 켜도, 12-22 검토).
 * 30초 뒤 다시 붙는다(다시 붙을 때 지금 토큰을 읽음). 출입증이 만료돼 끊겼으면 다시 붙지 않고 `onTokenExpired`를 부른다 —
 * 켜 둔 탭이 만료된 출입증으로 30초마다 끝없이 붙기만 하고 새 예약 소리는 말없이 끊겨 있었다(12-23 검토).
 * @returns 떼기(타이머도 멈춤)
 */
export function retryAfterServerDisconnect(
  socket: Pick<Socket, "on" | "off" | "connect">,
  {
    delayMs = SERVER_DISCONNECT_RETRY_MS,
    onTokenExpired,
  }: { delayMs?: number; onTokenExpired?: () => void } = {},
): () => void {
  let lastCode: string | undefined;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const onError = (raw: unknown) => {
    const code = raw && typeof raw === "object" ? (raw as { code?: unknown }).code : undefined;
    lastCode = typeof code === "string" ? code : undefined;
  };
  const onConnect = () => {
    lastCode = undefined;
  };
  const onDisconnect = (reason: string) => {
    if (reason !== "io server disconnect") return;
    if (lastCode === TOKEN_EXPIRED_CODE) onTokenExpired?.();
    if (lastCode && NO_RETRY_CODES.has(lastCode)) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      socket.connect();
    }, delayMs);
  };

  socket.on("error", onError);
  socket.on("connect", onConnect);
  socket.on("disconnect", onDisconnect);
  return () => {
    if (timer) clearTimeout(timer);
    timer = null;
    socket.off("error", onError);
    socket.off("connect", onConnect);
    socket.off("disconnect", onDisconnect);
  };
}
