import { create } from "zustand";
import { queryClient } from "@/apps/web-admin/common/config/query-client";
import { ROUTES } from "@/apps/web-admin/common/constants/paths.constant";
import { markActive } from "@/apps/web-admin/common/utils/last-active.util";
import {
  setAccessToken as setTokenToStorage,
  removeAccessToken,
} from "@/apps/web-admin/common/utils/token.util";

interface AuthState {
  // 상태
  isInitialized: boolean;
  isAuthenticated: boolean;

  // 액션
  setInitialized: (value: boolean) => void;
  login: (args: { navigate?: any; accessToken?: string }) => void;
  logout: (navigate?: any) => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  // 초기 상태
  isInitialized: false,
  isAuthenticated: false,

  // 초기화 플래그 설정
  setInitialized: (value: boolean) =>
    set({
      isInitialized: value,
    }),

  // 로그인 (localStorage에만 토큰 저장)
  login: ({ navigate, accessToken }) => {
    set({ isAuthenticated: true, isInitialized: true });
    if (accessToken) {
      setTokenToStorage(accessToken);
      markActive();
    }

    if (navigate && typeof window !== "undefined") {
      navigate(ROUTES.ROOT);
    }
  },

  // 로그아웃 (localStorage에서 토큰 제거)
  logout: (navigate) => {
    removeAccessToken();
    // 뒤로 가기로 돌아와도 앞서 본 회원 정보가 다시 보이지 않게
    queryClient.clear();
    set({ isAuthenticated: false, isInitialized: false });
    // 로그인 페이지로 이동
    if (navigate) {
      navigate(ROUTES.AUTH.LOGIN);
    }
  },
}));
