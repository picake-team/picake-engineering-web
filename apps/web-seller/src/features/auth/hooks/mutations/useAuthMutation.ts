import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/apps/web-seller/features/auth/store/auth.store";
import { authApi } from "@/apps/web-seller/features/auth/apis/auth.api";
import { useAlertStore } from "@/apps/web-seller/common/store/alert.store";
import { logoutWithDevice } from "@/apps/web-seller/common/components/providers/SellerAppBridgeProvider";
import { isActAsMode } from "@/apps/web-seller/common/utils/act-as.util";
import getApiMessage from "@/apps/web-seller/common/utils/getApiMessage";
import { revokeLogin } from "@/apps/web-seller/common/utils/revoke-login.util";
import { getAccessToken } from "@/apps/web-seller/common/utils/token.util";
import { isRegisterTicketInvalid } from "@/apps/web-seller/features/auth/constants/auth.constant";
import { clearPendingOAuthRegister } from "@/apps/web-seller/features/auth/utils/oauth-callback-pending.util";
import { ROUTES } from "@/apps/web-seller/common/constants/route-paths.constant";
import type {
  FindAccountRequestDto,
  PhoneVerificationPurpose,
} from "@/apps/web-seller/features/auth/types/auth.dto";
import { saveLastLoginProvider } from "@/apps/web-seller/features/auth/utils/last-login-provider.util";

export function useLogout() {
  const { logout } = useAuthStore();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async () => Promise.resolve(),
    onSuccess: () => {
      // 판매자 앱이면 이 휴대폰의 알림 토큰을 먼저 해제한다(손님 앱과 같은 흐름, 길어도 3초).
      // 기다리는 동안 로그아웃 버튼이 처리 중으로 보이게(두 번 눌리지 않게) 돌려준다
      return logoutWithDevice(() => {
        // 대신 입력 중(기획 I-41)의 로그아웃은 대신 입력만 끝낸다 — 사장님 출입증은 그대로 둔다
        if (!isActAsMode()) revokeLogin(getAccessToken());
        logout(navigate);
      });
    },
  });
}

// 휴대폰 인증번호 발송 뮤테이션
export function useSendPhoneVerification() {
  const { addAlert } = useAlertStore();

  return useMutation({
    mutationFn: ({ phone, purpose }: { phone: string; purpose: PhoneVerificationPurpose }) =>
      authApi.sendPhoneVerification(phone, purpose),
    onSuccess: (response) => {
      addAlert({
        message: getApiMessage.success(response),
        title: "성공",
        severity: "success",
      });
    },
    onError: (error) => {
      addAlert({
        message: getApiMessage.error(error),
        severity: "error",
      });
    },
  });
}

// 휴대폰 인증번호 검증 뮤테이션
export function useVerifyPhoneCode() {
  const { addAlert } = useAlertStore();

  return useMutation({
    mutationFn: authApi.verifyPhoneCode,
    onError: (error) => {
      addAlert({
        message: getApiMessage.error(error),
        severity: "error",
      });
    },
  });
}

/**
 * 판매자 앱 심사용 로그인 (SC-62) — 코드가 맞으면 심사용 사장님 계정으로 들어가 홈을 연다.
 * 틀리면 서버 문구("심사용 로그인 코드가 올바르지 않습니다.")를 알림으로 보여 준다(손님 앱과 같은 방식).
 */
export function useReviewLogin() {
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const { addAlert, clearAllAlerts } = useAlertStore();

  return useMutation({
    mutationFn: authApi.reviewLogin,
    onSuccess: (data) => {
      // 앞서 틀린 코드의 오류 알림이 홈까지 남지 않게 지운다
      clearAllAlerts();
      login({ navigate, accessToken: data.accessToken });
    },
    onError: (error) => {
      addAlert({
        message: getApiMessage.error(error),
        severity: "error",
      });
    },
  });
}

// 구글 회원가입 `GOOGLE_REGISTRATION` 인증 완료 후 POST /auth/google/register
export function useGoogleRegister() {
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const { addAlert } = useAlertStore();

  return useMutation({
    mutationFn: authApi.googleRegister,
    onSuccess: (data) => {
      saveLastLoginProvider("google");
      login({ navigate, accessToken: data.accessToken });
    },
    onError: (error) => {
      if (isRegisterTicketInvalid(error)) {
        // 가입표가 30분 지났거나 잘못됨 — 이 화면에서는 가입할 수 없어 로그인부터 다시
        clearPendingOAuthRegister();
        navigate(ROUTES.AUTH.LOGIN, { replace: true });
      }
      addAlert({
        message: getApiMessage.error(error),
        severity: "error",
      });
    },
  });
}

// 카카오 회원가입 `KAKAO_REGISTRATION` 인증 완료 후 POST /auth/kakao/register
export function useKakaoRegister() {
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const { addAlert } = useAlertStore();

  return useMutation({
    mutationFn: authApi.kakaoRegister,
    onSuccess: (data) => {
      saveLastLoginProvider("kakao");
      login({ navigate, accessToken: data.accessToken });
    },
    onError: (error) => {
      if (isRegisterTicketInvalid(error)) {
        // 가입표가 30분 지났거나 잘못됨 — 이 화면에서는 가입할 수 없어 로그인부터 다시
        clearPendingOAuthRegister();
        navigate(ROUTES.AUTH.LOGIN, { replace: true });
      }
      addAlert({
        message: getApiMessage.error(error),
        severity: "error",
      });
    },
  });
}

export function useNaverRegister() {
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const { addAlert } = useAlertStore();

  return useMutation({
    mutationFn: authApi.naverRegister,
    onSuccess: (data) => {
      saveLastLoginProvider("naver");
      login({ navigate, accessToken: data.accessToken });
    },
    onError: (error) => {
      if (isRegisterTicketInvalid(error)) {
        // 가입표가 30분 지났거나 잘못됨 — 이 화면에서는 가입할 수 없어 로그인부터 다시
        clearPendingOAuthRegister();
        navigate(ROUTES.AUTH.LOGIN, { replace: true });
      }
      addAlert({
        message: getApiMessage.error(error),
        severity: "error",
      });
    },
  });
}

/** 휴대폰 `FIND_ACCOUNT` 인증 완료 후 — POST /auth/find-account */
export function useFindAccount() {
  const { addAlert } = useAlertStore();

  return useMutation({
    mutationFn: (dto: FindAccountRequestDto) => authApi.findAccount(dto),
    onError: (error) => {
      addAlert({
        message: getApiMessage.error(error),
        severity: "error",
      });
    },
  });
}
