/**
 * 로그아웃한 출입증을 서버에서도 못 쓰게 한다(2026-12-31). 이 기기에서 지우기만 하면 만료될 때까지 살아 있었다.
 * 화면은 기다리지 않고, 실패해도 이 기기에서는 이미 로그아웃이다. 로그아웃하고 바로 창을 닫아도 가게 keepalive로 보내고,
 * 401을 받으면 로그인하라고 알리는 consumerClient는 쓰지 않는다
 */
export function revokeLogin(accessToken: string | null): void {
  if (!accessToken) return;
  void fetch(`${process.env.NEXT_PUBLIC_API_DOMAIN}/v1/consumer/auth/logout`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    keepalive: true,
  }).catch(() => undefined);
}
