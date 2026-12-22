"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BottomSheet } from "@/apps/web-user/common/components/bottom-sheets/BottomSheet";
import { Button } from "@/apps/web-user/common/components/buttons/Button";
import { Toast } from "@/apps/web-user/common/components/toast/Toast";
import { useOpenExternal } from "@/apps/web-user/common/hooks/useOpenExternal";
import { useAuthHasHydrated, useAuthStore } from "@/apps/web-user/common/store/auth.store";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { isWebViewEnvironment } from "@/apps/web-user/common/utils/webview.bridge";
import {
  clearLoginPending,
  currentNavigationType,
  isIosDevice,
  loginBrowserUrl,
  markOpenInBrowser,
  safariOpenUrl,
  takeLoginBounce,
  type LoginPending,
} from "@/apps/web-user/features/auth/utils/login-bounce.util";

interface BounceState {
  pending: LoginPending;
  /** open: "Safari로 열기"(첫 튕김), copy: "주소 복사"(Safari로 열기가 안 됐을 때) */
  mode: "open" | "copy";
}

const COPIED_MESSAGE = "Safari에 붙여 넣을 주소를 복사했어요";

/**
 * 로그인이 튕긴 앱 안 브라우저(2026-12-22, ChatGPT 아이폰 앱)에서 사이트가 다시 열렸을 때 뜨는 창. 아이폰만.
 * 알아채는 규칙은 `login-bounce.util`. 제목 한 줄 + 버튼 하나(설명 글 없음).
 * - "Safari로 열기": 누른 순간 주소를 복사해 두고 Safari로 연다. 1.5초 안에 화면이 그대로면(열리지 않음)
 *   같은 창을 "주소 복사"로 다시 띄운다. 앱 안 브라우저만 닫혔다가 다시 열려도 "주소 복사"로.
 * 이미 로그인돼 있으면(다른 창에서 끝냈으면) 띄우지 않는다. 앱(웹뷰)·다른 페이지 안(iframe)에서는 쓰지 않는다.
 * RootWrapperLayout에 한 번 붙는다.
 */
export function LoginBounceSheet() {
  const hasHydrated = useAuthHasHydrated();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [bounce, setBounce] = useState<BounceState | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const reportedRef = useRef(false);
  const { open } = useOpenExternal();
  // 알림 띠는 onClose가 바뀌면 시간을 다시 세서 같은 함수를 넘긴다
  const closeCopyMessage = useCallback(() => setCopyMessage(null), []);

  // 페이지를 새로 열 때 한 번. 뒤로 가기로 되살아난 화면(로그인 화면에서 뒤로)은 표시만 지운다
  useEffect(() => {
    // 다른 페이지 안(로그인 회사 동의 화면이 약관을 끼워 보일 때 등)에서는 표시를 건드리지 않는다
    if (isWebViewEnvironment() || window.self !== window.top) return;
    const pending = takeLoginBounce({
      pathname: window.location.pathname,
      navigationType: currentNavigationType(),
      referrer: document.referrer,
      host: window.location.host,
    });
    if (pending && isIosDevice(window.navigator.userAgent, window.navigator.maxTouchPoints)) {
      setBounce({ pending, mode: pending.kind === "login" ? "open" : "copy" });
    }
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) clearLoginPending();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  // 로그인 상태를 읽은 뒤 한 번 기록하고 띄운다
  useEffect(() => {
    if (!bounce || !hasHydrated || reportedRef.current) return;
    reportedRef.current = true;
    if (isAuthenticated) return;
    const { provider, kind } = bounce.pending;
    if (kind === "login") {
      trackEvent("fail_social_auth", { provider, fail_reason: "bounced" });
    } else {
      trackEvent("fail_login_browser", { provider, fail_reason: "came_back" });
    }
    setIsOpen(true);
  }, [bounce, hasHydrated, isAuthenticated]);

  if (!bounce) return null;

  const { pending, mode } = bounce;

  const handleOpenSafari = () => {
    const url = loginBrowserUrl(window.location.origin, pending.from);
    trackEvent("engage_login_browser", { provider: pending.provider, action: "open" });
    // Safari가 열리지 않고 이 창만 닫혔다가 다시 열리면 알아채도록(그때는 주소 복사로)
    markOpenInBrowser(pending);
    setIsOpen(false);
    open(safariOpenUrl(url), {
      copyText: url,
      copyNow: true,
      onFallback: () => {
        clearLoginPending();
        trackEvent("fail_login_browser", { provider: pending.provider, fail_reason: "not_opened" });
        setBounce({ pending, mode: "copy" });
        setIsOpen(true);
      },
    });
  };

  const handleCopy = () => {
    const url = loginBrowserUrl(window.location.origin, pending.from);
    trackEvent("engage_login_browser", { provider: pending.provider, action: "copy" });
    setIsOpen(false);
    // 누른 순간에 복사해야 아이폰이 허락한다(기다린 뒤에는 막힘)
    const fallback = `Safari에서 ${window.location.host}을 열어 주세요`;
    try {
      const copying = window.navigator.clipboard?.writeText(url);
      if (!copying) {
        setCopyMessage(fallback);
        return;
      }
      copying.then(
        () => setCopyMessage(COPIED_MESSAGE),
        () => setCopyMessage(fallback),
      );
    } catch {
      setCopyMessage(fallback);
    }
  };

  return (
    <>
      <BottomSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Safari에서 로그인해 주세요"
        zIndexClassName="z-sheet-over"
      >
        <div className="px-[20px] pb-[20px] pt-[16px]">
          {mode === "open" ? (
            <Button onClick={handleOpenSafari}>Safari로 열기</Button>
          ) : (
            <Button onClick={handleCopy}>주소 복사</Button>
          )}
        </div>
      </BottomSheet>
      {copyMessage && (
        <Toast
          message={copyMessage}
          iconName="copy"
          iconClassName="text-gray-500"
          duration={3500}
          onClose={closeCopyMessage}
        />
      )}
    </>
  );
}
