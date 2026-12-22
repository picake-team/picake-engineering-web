"use client";

import { useEffect } from "react";
import Image from "next/image";
import { Icon } from "@/apps/web-user/common/components/icons";
import {
  AppleLogoIcon,
  NaverLogoIcon,
  oauthAppleLoginButtonClassName,
  oauthGoogleLoginButtonClassName,
  oauthKakaoLoginButtonClassName,
  oauthLoginButtonIconClassName,
  oauthNaverLoginButtonClassName,
} from "@/apps/web-user/common/components/buttons/oauth-provider-login-buttons";
import {
  getAppleOAuthLoginUrl,
  getGoogleOAuthLoginUrl,
  getKakaoOAuthLoginUrl,
  getNaverOAuthLoginUrl,
} from "@/apps/web-user/features/auth/utils/oauth-login-url.util";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { RecentLoginBubble } from "@/apps/web-user/features/auth/components/RecentLoginBubble";
import { useLastLoginProvider } from "@/apps/web-user/features/auth/hooks/useLastLoginProvider";
import { markLoginStart } from "@/apps/web-user/features/auth/utils/login-bounce.util";
import type { OAuthProvider } from "@/apps/web-user/common/types/analytics.type";

/** 네이버 키가 있는 환경만 네이버 버튼(검수 승인 전 상용은 키를 넣지 않는다). 빌드 때 정해져 서버·화면이 같다 */
const NAVER_LOGIN_ENABLED = Boolean(process.env.NEXT_PUBLIC_NAVER_CLIENT_ID);
/**
 * 애플 버튼 — 로그인 창(LoginBottomSheet)과 같은 네 버튼. 이 화면은 로그인이 풀렸을 때(401)와
 * 로그인 없이 예약 상세(알림톡 링크 등)를 열 때 오는 곳이라, 애플로 가입한 손님이 여기서 막히지 않게 둔다(11-16 검토).
 */
const APPLE_LOGIN_ENABLED = Boolean(process.env.NEXT_PUBLIC_APPLE_CLIENT_ID);

/**
 * 로그인 화면.
 * 로그인이 필요한 상황(401, 로그인 전용 화면 진입)에서 이동한다.
 *
 * 복귀 경로는 이동 직전에 `setPostLoginRedirect()` 로 저장되며,
 * OAuth 콜백에서 `consumePostLoginRedirect()` 로 사용한다.
 */
export default function LoginPage() {
  const { showAlert } = useAlertStore();
  const lastProvider = useLastLoginProvider();

  useEffect(() => {
    trackEvent("view_login_entry", { entry_point: "session_expired" });
  }, []);

  /**
   * authorize URL은 `window.location.origin`이 필요해 클릭 시점에 만든다.
   * 마운트 후 state로 채우면 버튼이 뒤늦게 나타나므로 버튼 자체는 항상 렌더링한다.
   */
  const handleLogin = (provider: OAuthProvider, getLoginUrl: () => string | null) => {
    trackEvent("engage_social_select", { provider });

    const url = getLoginUrl();
    if (!url) {
      showAlert({
        type: "error",
        title: "오류",
        message: "로그인 설정을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
      });
      return;
    }
    markLoginStart(provider);
    window.location.href = url;
  };

  return (
    <div className="flex min-h-screen flex-col bg-white px-5">
      <div className="flex flex-1 items-center justify-center">
        <Icon name="logoPicake" width={100} height={100} />
      </div>

      <div className="flex flex-col gap-2.5 pb-[calc(72px+env(safe-area-inset-bottom,0px))]">
        <button
          type="button"
          className={oauthKakaoLoginButtonClassName}
          onClick={() => handleLogin("kakao", getKakaoOAuthLoginUrl)}
        >
          <Image
            src="/images/contents/kakaotalk.png"
            alt=""
            width={20}
            height={20}
            className={oauthLoginButtonIconClassName}
          />
          카카오로 시작하기
          {lastProvider === "kakao" && <RecentLoginBubble />}
        </button>

        {NAVER_LOGIN_ENABLED && (
          <button
            type="button"
            className={oauthNaverLoginButtonClassName}
            onClick={() => handleLogin("naver", getNaverOAuthLoginUrl)}
          >
            <NaverLogoIcon />
            네이버로 시작하기
            {lastProvider === "naver" && <RecentLoginBubble />}
          </button>
        )}

        <button
          type="button"
          className={oauthGoogleLoginButtonClassName}
          onClick={() => handleLogin("google", getGoogleOAuthLoginUrl)}
        >
          <Image
            src="/images/contents/google.png"
            alt=""
            width={20}
            height={20}
            className={oauthLoginButtonIconClassName}
          />
          구글로 시작하기
          {lastProvider === "google" && <RecentLoginBubble />}
        </button>

        {APPLE_LOGIN_ENABLED && (
          <button
            type="button"
            className={oauthAppleLoginButtonClassName}
            onClick={() => handleLogin("apple", getAppleOAuthLoginUrl)}
          >
            <AppleLogoIcon />
            Apple로 시작하기
            {lastProvider === "apple" && <RecentLoginBubble />}
          </button>
        )}
      </div>
    </div>
  );
}
