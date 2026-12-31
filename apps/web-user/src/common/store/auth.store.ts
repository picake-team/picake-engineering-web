"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  isWebViewEnvironment,
  unregisterPushDevice,
} from "@/apps/web-user/common/utils/webview.bridge";
import { getQueryClient } from "@/apps/web-user/common/config/query-client";
import { clearPersonalDrafts } from "@/apps/web-user/common/utils/personal-drafts.util";
import { revokeLogin } from "@/apps/web-user/common/utils/revoke-login.util";
import { decodeJwtPayload } from "@/apps/web-user/features/auth/utils/jwt.util";

/**
 * 계정이 바뀌면 화면 캐시를 비운다. 채팅·주문·MY 캐시 키에 계정 구분이 없어, 새로고침 없이 다른 계정으로 들어가면
 * 앞 사람의 채팅방 이름·미리보기가 잠깐 보이고 앞 사람 방 번호로 이동했다(11-18 검토)
 */
function clearAccountCache() {
  getQueryClient().clear();
}

const AUTH_STORAGE_KEY = "picake:auth";

const tokenAccount = (token: string | null) =>
  token ? (decodeJwtPayload<{ sub?: string }>(token)?.sub ?? null) : null;

/**
 * 이 화면(탭)을 연 손님 계정. 다른 탭에서 로그아웃(출입증 없음)을 거쳐 다른 계정이 들어와도 알아보게, 지금 출입증과 따로 기억한다 —
 * 앞뒤 출입증만 견주면 A → 없음 → B가 새로고침 없이 지나가, A가 열어 둔 "회원탈퇴"·번호 바꾸기가 B에게 적용된다(12-23 검토)
 */
let pageAccount: string | null = null;

/** 저장소에 있는 출입증(다른 탭이 방금 바꾼 것일 수 있다). 저장소를 못 읽으면(막힌 브라우저) undefined */
function readStoredToken(): string | null | undefined {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? ((JSON.parse(raw).state?.accessToken as string | null | undefined) ?? null) : null;
  } catch {
    return undefined;
  }
}

interface AuthState {
  // 상태
  isAuthenticated: boolean;
  accessToken: string | null;

  // 액션
  login: (token: string) => void;
  handleLogoutByEnvironment: () => Promise<void>;
  logout: () => void;
  getAccessToken: () => string | null;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // 초기 상태
      isAuthenticated: false,
      accessToken: null,

      // 로그인 처리 (앱이면 useWebViewBridge가 로그인을 보고 이 휴대폰을 알림 받을 곳으로 등록)
      login: (token: string) => {
        if (get().accessToken !== token) clearAccountCache();
        pageAccount = tokenAccount(token);
        set({
          accessToken: token,
          isAuthenticated: true,
        });
      },

      // 손님이 누른 로그아웃. 앱이면 서버에서 이 휴대폰의 알림 연결을 먼저 지우고(3초까지만 기다리고 그래도 로그아웃),
      // 출입증을 서버에서도 끊는다
      handleLogoutByEnvironment: async () => {
        const token = get().accessToken;
        if (isWebViewEnvironment()) {
          await unregisterPushDevice();
        }
        revokeLogin(token);
        get().logout();
        clearPersonalDrafts();
      },

      // 로그아웃 처리 (Zustand 상태 초기화). 로그인이 끝나(401) 로그아웃할 때는 이것만 부른다
      logout: () => {
        set({
          accessToken: null,
          isAuthenticated: false,
        });
        clearAccountCache();
      },

      // 현재 토큰 조회
      getAccessToken: () => {
        return get().accessToken;
      },
    }),
    {
      name: AUTH_STORAGE_KEY,
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        accessToken: state.accessToken,
      }),
    },
  ),
);

/**
 * 저장소의 로그인을 이 탭에 맞춘다. 이 화면을 연 계정과 다른 계정이면 받아들이지 않고(옛 화면이 새 계정으로 요청하지 않게)
 * 처음부터 다시 연다. @returns 맞췄으면 true, 다시 여는 중이면 false
 */
function adoptStoredLogin(): boolean {
  const current = useAuthStore.getState().accessToken;
  const stored = readStoredToken();
  if (stored === undefined || stored === current) return true;
  const before = tokenAccount(current);
  const after = tokenAccount(stored);
  pageAccount ??= before;
  if (after && pageAccount && after !== pageAccount) {
    window.location.reload();
    return false;
  }
  void useAuthStore.persist.rehydrate();
  pageAccount ??= after;
  if (before !== after) clearAccountCache();
  return true;
}

/**
 * 다른 탭에서 로그인·로그아웃하면 이 탭도 맞춘다(12-23 검토). @returns 떼기
 * - 한 탭에서 로그아웃해도 다른 탭은 새로고침 전까지 그대로 쓸 수 있었다(공용 PC)
 * - 다른 계정으로 바뀌었으면 화면에 남은 앞 계정 내용이 섞이지 않게 처음부터 다시 연다
 * - 멈춰 있던 탭(휴대폰 사파리)은 저장소 알림을 못 받을 수 있어, 화면으로 돌아올 때도 한 번 맞춘다
 */
export function syncAuthAcrossTabs(): () => void {
  pageAccount ??= tokenAccount(useAuthStore.getState().accessToken);
  const onStorage = (event: StorageEvent) => {
    if (event.key === AUTH_STORAGE_KEY) adoptStoredLogin();
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") adoptStoredLogin();
  };
  window.addEventListener("storage", onStorage);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

/**
 * 만료(401)를 받은 요청이 지금 저장된 로그인으로 보낸 것인지. 옛 탭이 만료된 출입증으로 보낸 요청의 401이
 * 방금 다른 탭에서 새로 한 로그인을 지우지 않게, 저장소를 다시 읽고 견준다(12-23 검토)
 */
export function isCurrentLogin(sentAuthorization: unknown): boolean {
  if (!adoptStoredLogin()) return false; // 다른 계정으로 바뀌어 다시 여는 중
  const token = useAuthStore.getState().accessToken;
  return !token || typeof sentAuthorization !== "string" || sentAuthorization === `Bearer ${token}`;
}

const subscribeHydration = (onChange: () => void) =>
  useAuthStore.persist.onFinishHydration(onChange);
const isHydrated = () => useAuthStore.persist.hasHydrated();
const isHydratedOnServer = () => false;

/**
 * 저장된 로그인을 읽었는지. 처음 열 때만 서버가 그린 화면에 맞춰 false로 시작하고, 화면을 옮겨 새로 그리는 부품은
 * 첫 그림부터 true다(전에는 부품마다 false로 시작해, 홈으로 돌아올 때마다 알림 점이 한 번 없다가 떴다 — 12-23)
 */
export const useAuthHasHydrated = () =>
  useSyncExternalStore(subscribeHydration, isHydrated, isHydratedOnServer);
