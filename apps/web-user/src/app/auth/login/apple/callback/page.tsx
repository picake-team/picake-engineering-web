"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authApi } from "@/apps/web-user/features/auth/apis/auth.api";
import { useAuthStore } from "@/apps/web-user/common/store/auth.store";
import { isServerAuthMessage } from "@/apps/web-user/features/auth/constants/auth.constant";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { decodeJwtPayload } from "@/apps/web-user/features/auth/utils/jwt.util";
import { resolveSocialAuthFailReason } from "@/apps/web-user/features/auth/utils/social-auth-error.util";
import {
  clearAllRegisterTickets,
  saveRegisterTicket,
} from "@/apps/web-user/features/auth/utils/register-ticket.util";
import { saveLastLoginProvider } from "@/apps/web-user/features/auth/utils/last-login-provider.util";
import { checkOAuthCallbackState } from "@/apps/web-user/features/auth/utils/naver-oauth-state.util";
import {
  clearPostLoginRedirect,
  consumePostLoginRedirect,
} from "@/apps/web-user/features/auth/utils/post-login-redirect.util";

/**
 * 애플 OAuth 콜백 — `/auth/login/apple`(route.ts)이 폼바디를 파싱해 `code`를 쿼리로 붙여 여기로
 * 리다이렉트합니다. 이후 흐름은 `/auth/login/google`과 동일하게 `code`로
 * `/v1/consumer/auth/apple/login`을 호출합니다.
 * 휴대폰 미연동 시 → 가입표 `registerToken`을 이 탭에 두고(저장이 안 되면 다시 로그인) `/auth/register/apple`으로 이동
 */
function AppleAuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useAuthStore((s) => s.login);
  const { showAlert } = useAlertStore();
  // code·state는 한 번만 쓴다 — 효과가 다시 돌아도 두 번째는 건너뜀(state를 이미 써서 실패로 보이지 않게, 네이버와 같음)
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;
    const code = searchParams.get("code");
    // 이 탭이 시작한 로그인인지(남이 자기 계정으로 시작한 로그인의 돌아오는 주소를 받지 않게, 12-22 검토)
    const stateValid = checkOAuthCallbackState(code, searchParams.get("state"));
    const appleName = searchParams.get("appleName");
    if (!code) {
      // 애플 인증 화면에서 사용자가 취소한 경우 error만 붙어 리다이렉트됨
      trackEvent("fail_social_auth", { provider: "apple", fail_reason: "cancel" });
      router.replace(PATHS.HOME);
      return;
    }
    if (!stateValid) {
      clearPostLoginRedirect();
      trackEvent("fail_social_auth", { provider: "apple", fail_reason: "auth_error" });
      router.replace(PATHS.HOME);
      showAlert({
        type: "error",
        title: "오류",
        message: "로그인을 확인하지 못했어요. 다시 로그인해 주세요.",
      });
      return;
    }

    const run = async () => {
      trackEvent("request_social_auth", { provider: "apple" });

      try {
        const data = await authApi.appleLogin(code);
        const userId = decodeJwtPayload<{ sub: string }>(data.accessToken)?.sub;
        if (userId) {
          trackEvent("success_login", { provider: "apple", user_id: userId });
        }
        // 로그인 화면 "최근 로그인" 말풍선
        saveLastLoginProvider("apple");
        clearAllRegisterTickets();
        login(data.accessToken);
        // 카카오·구글·네이버 콜백처럼 로그인 전에 보던 곳으로(예약 창에서 "로그인하고 예약신청", 알림톡 예약 상세 등).
        // 전에는 애플만 늘 홈으로 가고 돌아갈 곳이 남아 있었다(11-16 검토)
        router.replace(consumePostLoginRedirect());
      } catch (error: unknown) {
        const err = error as {
          response?: {
            data?: { data?: { registerToken?: string; message?: string } };
          };
        };
        const { registerToken, message } = err?.response?.data?.data || {};

        if (isServerAuthMessage(message, "PHONE_VERIFICATION_REQUIRED") && registerToken) {
          // 가입표: 서버가 확인한 소셜 ID(카카오는 번호·이름도)가 들어 있어 가입은 이 값으로만 한다(30분).
          // 이 탭에만 둔다 — 저장이 안 되면 state 확인 실패처럼 다시 로그인하게 한다. 주소로 넘기던 대비책은
          // 남이 자기 소셜 계정으로 받은 가입표를 링크로 건네는 길이라 없앴다(12-22 검토)
          if (!saveRegisterTicket("apple", registerToken)) {
            clearPostLoginRedirect();
            trackEvent("fail_social_auth", { provider: "apple", fail_reason: "auth_error" });
            router.replace(PATHS.HOME);
            showAlert({
              type: "error",
              title: "오류",
              message: "로그인을 확인하지 못했어요. 다시 로그인해 주세요.",
            });
            return;
          }
          const params = new URLSearchParams();
          if (appleName) {
            params.set("appleName", appleName);
          }
          router.replace(
            params.toString()
              ? `${PATHS.AUTH.APPLE_REGISTER}?${params.toString()}`
              : PATHS.AUTH.APPLE_REGISTER,
          );
        } else {
          trackEvent("fail_social_auth", {
            provider: "apple",
            fail_reason: resolveSocialAuthFailReason(error),
          });
          router.replace(PATHS.HOME);
          showAlert({
            type: "error",
            title: "오류",
            message: getApiMessage.error(error),
          });
        }
      }
    };

    void run();
  }, [searchParams, router, login, showAlert]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-gray-50">
      <p className="text-sm text-gray-600">애플 로그인 처리 중...</p>
    </div>
  );
}

export default function AppleAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50">
          <p className="text-sm text-gray-600">로딩 중...</p>
        </div>
      }
    >
      <AppleAuthCallbackContent />
    </Suspense>
  );
}
