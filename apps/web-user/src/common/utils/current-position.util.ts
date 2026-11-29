"use client";

import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import {
  isWebViewEnvironment,
  requestLocationFromApp,
} from "@/apps/web-user/common/utils/webview.bridge";

/**
 * 손님이 누른 "지금 위치" 요청(동네 창 "현재 위치로 설정"). 새 위치를 받으면 좌표, 못 받으면 null.
 * 거부했으면 위치 설정 안내 창은 store(handleLocationRequestFailure)가 띄운다.
 *
 * 앱은 위치를 store에 넣기만 하고 주소가 바뀔 때를 기다리던 방식이라, 같은 구에서 다시 누르면 주소가 안 바뀌어
 * 창이 닫히지 않고 버튼이 막힌 채로 남았다(2026-11-28 결정 2번 D). 그래서 받은 위치 횟수(locationSeq)로
 * 새 위치가 왔는지 보고 바로 돌려준다.
 */
export async function requestCurrentPosition(): Promise<{
  latitude: number;
  longitude: number;
} | null> {
  const store = useUserCurrentLocationStore;
  const seqBefore = store.getState().locationSeq;

  if (isWebViewEnvironment()) {
    await requestLocationFromApp({ userInitiated: true });
    const { locationSeq, latitude, longitude } = store.getState();
    if (locationSeq === seqBefore || latitude == null || longitude == null) return null;
    return { latitude, longitude };
  }

  if (typeof navigator === "undefined" || !navigator.geolocation) {
    store.getState().handleLocationRequestFailure();
    return null;
  }

  store.getState().markLocationRequestUserInitiated();
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        store.getState().clearLocationRequestFlag();
        store.getState().setLocation(latitude, longitude);
        resolve({ latitude, longitude });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          store.getState().handleLocationRequestFailure();
        } else {
          store.getState().clearLocationRequestFlag();
        }
        resolve(null);
      },
      // 눌렀으니 새 위치를. 10초 넘으면 그만(창은 그대로, 손으로 고를 수 있다)
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60 * 1000 },
    );
  });
}
