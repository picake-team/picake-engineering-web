/**
 * 로그아웃한 출입증을 서버에서도 못 쓰게 한다(2026-12-31, 손님·사장님 웹과 같음). 화면은 기다리지 않고, 실패해도 이 기기에서는
 * 이미 로그아웃이다. 로그아웃하고 바로 창을 닫아도 가게 keepalive로 보낸다
 */
export function revokeLogin(accessToken: string | null): void {
  if (!accessToken) return;
  void fetch(`${import.meta.env.VITE_PUBLIC_API_DOMAIN}/v1/admin/auth/logout`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    keepalive: true,
  }).catch(() => undefined);
}
