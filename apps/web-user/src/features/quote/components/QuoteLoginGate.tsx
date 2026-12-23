"use client";

import type { ReactNode } from "react";
import { LoginGate } from "@/apps/web-user/features/auth/components/LoginGate";

/** 견적 요청은 내 것만 보이므로 로그인이 필요하다 */
export function QuoteLoginGate({
  children,
  fallbackHeader,
}: {
  children: ReactNode;
  fallbackHeader?: ReactNode;
}) {
  return (
    <LoginGate
      message="로그인하면 내 견적 요청을 볼 수 있어요"
      entryPoint="quote_request"
      header={fallbackHeader}
    >
      {children}
    </LoginGate>
  );
}
