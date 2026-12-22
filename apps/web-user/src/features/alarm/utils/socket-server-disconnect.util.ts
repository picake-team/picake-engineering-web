import type { Socket } from "socket.io-client";

/** 서버가 끊을 때 보낸 코드 중 다시 붙어도 소용없는 것(출입증이 없거나 계정이 없음) — 다시 로그인해야 한다 */
const NO_RETRY_CODES = new Set([
  "NO_TOKEN",
  "INVALID_TOKEN",
  "USER_NOT_FOUND",
  "ROLE_NOT_AUTHORIZED",
]);

/** 서버가 끊은 뒤 다시 붙기까지 */
export const SERVER_DISCONNECT_RETRY_MS = 30_000;

/**
 * socket.io는 서버가 끊으면(`io server disconnect`) 스스로 다시 붙지 않는다. 서버는 점검 모드일 때와 접속 확인 중 오류(DB 등)가
 * 나면 끊는데, 그러면 켜 둔 탭은 새로고침할 때까지 실시간 알림이 끊겼다(점검을 끄고 서버를 다시 켜도, 12-22 검토).
 * 30초 뒤 다시 붙는다. 출입증이 만료돼 끊긴 경우도 그사이 다른 요청이 새 출입증을 받아 두면 붙는다(다시 붙을 때 지금 토큰을 읽음).
 * @returns 떼기(타이머도 멈춤)
 */
export function retryAfterServerDisconnect(
  socket: Pick<Socket, "on" | "off" | "connect">,
  delayMs: number = SERVER_DISCONNECT_RETRY_MS,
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
