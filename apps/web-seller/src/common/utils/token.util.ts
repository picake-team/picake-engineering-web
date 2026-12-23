/**
 * 토큰 관련 유틸리티 함수
 */
import { getActAsToken } from "@/apps/web-seller/common/utils/act-as.util";
import {
  isOtherAccountToken,
  setPageAccount,
} from "@/apps/web-seller/common/utils/page-account.util";

const ACCESS_TOKEN_KEY = "accessToken";

/**
 * 액세스 토큰 가져오기. 운영자 대신 입력 중(기획 I-41)이면 이 탭의 대리 출입증을 먼저 쓴다
 * (사장님 출입증은 localStorage에 그대로 둔다)
 */
export const getAccessToken = (): string | null => {
  if (typeof window === "undefined") {
    return null;
  }
  return getActAsToken() ?? localStorage.getItem(ACCESS_TOKEN_KEY);
};

/**
 * localStorage에 액세스 토큰 저장
 */
export const setAccessToken = (token: string): void => {
  if (typeof window !== "undefined") {
    localStorage.setItem(ACCESS_TOKEN_KEY, token);
    setPageAccount(token);
  }
};

/**
 * localStorage에서 액세스 토큰 제거
 */
export const removeAccessToken = (): void => {
  if (typeof window !== "undefined") {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
  }
};

/**
 * 다른 탭에서 다른 계정으로 로그인하면 이 탭의 옛 계정 화면을 첫 화면부터 다시 연다(main에서 한 번).
 * 알림이 늦게 와도 요청할 때 한 번 더 본다(`axios.config`). 운영자 대신 입력 탭은 자기 출입증을 써서 상관없다
 */
export const installAccountGuard = (): void => {
  window.addEventListener("storage", (event) => {
    if (event.key !== ACCESS_TOKEN_KEY || !event.newValue || getActAsToken()) return;
    if (isOtherAccountToken(event.newValue)) window.location.replace("/");
  });
};
