"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Toast } from "@/apps/web-user/common/components/toast/Toast";
import { openExternalUrl } from "@/apps/web-user/common/utils/external-link.util";
import { copyFallbackMessage, copyText } from "@/apps/web-user/common/utils/clipboard.util";
import { isWebViewEnvironment } from "@/apps/web-user/common/utils/webview.bridge";

/** 이 시간 안에 화면이 내려가지 않으면 바깥 앱이 열리지 않은 것으로 본다(간편 입금과 같음) */
const LEAVE_TIMEOUT_MS = 1500;

export interface ExternalFallback {
  /** 열리지 않았을 때 손님이 붙여 넣을 값(채널 이름·번호·주소) */
  copyText: string;
  /** 복사한 뒤 보일 짧은 안내. 없으면 띠 없이 onFallback만(부르는 쪽이 대신할 길을 직접 보인다) */
  message?: string;
  /**
   * 열기 전에 바로 복사한다. 아이폰은 누른 순간에만 복사를 허락해서 1.5초 뒤 복사는 막힐 수 있다 —
   * 열기가 앱 안 브라우저를 닫아 버릴 수도 있는 곳(로그인 튕김 "Safari로 열기")에 쓴다
   */
  copyNow?: boolean;
  /** 열리지 않았을 때(복사 뒤) */
  onFallback?: () => void;
}

/**
 * 카카오톡 채팅·인스타·메일·전화 같은 바깥 앱 열기 + 열리지 않았을 때 대신할 길(값 복사 + 안내).
 * 앱에서는 앱이 열었는지 답해 주므로 열지 못했을 때(열 앱이 없음)만 대신할 길을 보인다.
 * 브라우저는 알 수 없어 1.5초 안에 화면이 내려가지 않으면 열리지 않은 것으로 본다.
 */
export function useOpenExternal() {
  const [message, setMessage] = useState<string | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const open = useCallback((url: string, fallback?: ExternalFallback) => {
    cleanupRef.current?.();

    // 누른 순간 복사(아이폰은 이때만 허락)는 결과를 들고 있다가 안내를 고를 때 쓴다
    const copiedNow = fallback?.copyNow ? copyText(fallback.copyText) : null;
    const showFallback = async () => {
      if (!fallback) return;
      const copied = await (copiedNow ?? copyText(fallback.copyText));
      fallback.onFallback?.();
      // 복사가 막혔으면 "복사했어요" 대신 값을 보인다(12-23 검토)
      if (fallback.message)
        setMessage(copyFallbackMessage(fallback.message, fallback.copyText, copied));
    };

    if (isWebViewEnvironment()) {
      openExternalUrl(url).catch(() => void showFallback());
      return;
    }

    let left = false;
    const markHidden = () => {
      if (document.hidden) left = true;
    };
    const markLeft = () => {
      left = true;
    };
    document.addEventListener("visibilitychange", markHidden);
    window.addEventListener("pagehide", markLeft);
    window.addEventListener("blur", markLeft);

    const cleanup = () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", markHidden);
      window.removeEventListener("pagehide", markLeft);
      window.removeEventListener("blur", markLeft);
      cleanupRef.current = null;
    };
    const timer = window.setTimeout(() => {
      cleanup();
      if (left || document.hidden) return;
      void showFallback();
    }, LEAVE_TIMEOUT_MS);
    cleanupRef.current = cleanup;

    void openExternalUrl(url);
  }, []);

  const toast = message ? (
    <Toast
      message={message}
      iconName="copy"
      iconClassName="text-gray-500"
      duration={3500}
      onClose={() => setMessage(null)}
    />
  ) : null;

  return { open, toast };
}
