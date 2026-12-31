import { useAuthStore } from "@/apps/web-user/common/store/auth.store";

/** 화면에서만 위치를 쓰는 두 가지. 가까운 순 목록은 서버가 스스로 적는다 */
type LocationUsagePurpose =
  | "MAP" // 지도에 내 위치 표시
  | "AREA_NAME"; // 내 위치로 동네 이름 찾기

/**
 * 손님 위치를 쓴 때를 서버에 남긴다(위치정보법 제16조 ② 확인자료, 처리방침에 6개월 보관으로 적음, 2026-12-31).
 * 지도와 동네 찾기는 위치가 카카오로 바로 가서 우리 서버는 모른다. 좌표는 보내지 않고, 누구의 위치인지 모르는
 * 로그인 전에는 남기지 않는다. 기다리지 않고, 실패해도 화면은 그대로다(401 알림을 띄우는 consumerClient를 쓰지 않는 까닭)
 */
export function recordLocationUsage(purpose: LocationUsagePurpose): void {
  const token = useAuthStore.getState().accessToken;
  if (!token) return;
  void fetch(`${process.env.NEXT_PUBLIC_API_DOMAIN}/v1/consumer/location-usage`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ purpose }),
    keepalive: true,
  }).catch(() => undefined);
}
