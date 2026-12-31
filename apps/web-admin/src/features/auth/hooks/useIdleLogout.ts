import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAlertStore } from "@/apps/web-admin/common/store/alert.store";
import { isIdleTooLong, markActive } from "@/apps/web-admin/common/utils/last-active.util";
import { revokeLogin } from "@/apps/web-admin/common/utils/revoke-login.util";
import { getAccessToken } from "@/apps/web-admin/common/utils/token.util";
import { useAuthStore } from "@/apps/web-admin/features/auth/store/auth.store";

const CHECK_MS = 60 * 1000;
/** 쓰는 동안 저장소에 너무 자주 적지 않게 */
const MARK_MS = 10 * 1000;

/** 한 시간 쓰지 않으면 로그아웃한다. 창을 닫았다 다시 열거나 컴퓨터가 자다 깨도 마지막으로 쓴 때로 본다 */
export function useIdleLogout() {
  const navigate = useNavigate();

  useEffect(() => {
    /** @returns 로그아웃했으면 true */
    const check = () => {
      const token = getAccessToken();
      if (!token || !isIdleTooLong()) return false;
      revokeLogin(token);
      useAuthStore.getState().logout(navigate);
      useAlertStore.getState().addAlert({
        severity: "info",
        message: "한 시간 동안 쓰지 않아 로그아웃했습니다. 다시 로그인해 주세요.",
        autoHideDuration: null,
      });
      return true;
    };

    let markedAt = 0;
    // 오래 비운 뒤의 첫 누름은 "쓰는 중"으로 적기 전에 먼저 확인한다(시계가 멈췄다 깬 컴퓨터)
    const onUse = () => {
      const now = Date.now();
      if (now - markedAt < MARK_MS || check()) return;
      markedAt = now;
      markActive(now);
    };

    // 돌아왔을 때만 본다. 가려질 때도 보면 새로 고치는 순간 로그아웃돼 까닭을 못 본 채 로그인 화면이 떴다
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    onUse();
    const timer = setInterval(check, CHECK_MS);
    const events = ["pointerdown", "keydown", "wheel"] as const;
    events.forEach((name) => window.addEventListener(name, onUse, { passive: true }));
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      events.forEach((name) => window.removeEventListener(name, onUse));
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [navigate]);
}
