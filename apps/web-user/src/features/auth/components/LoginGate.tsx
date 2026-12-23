"use client";

import type { ReactNode } from "react";
import { Button } from "@/apps/web-user/common/components/buttons/Button";
import { useAuthHasHydrated, useAuthStore } from "@/apps/web-user/common/store/auth.store";
import { useLoginSheetStore } from "@/apps/web-user/common/store/login-sheet.store";
import type { LoginEntryPoint } from "@/apps/web-user/common/types/analytics.type";

/**
 * 내 것만 보이는 화면(내 예약·내 견적·채팅·후기…)을 로그인 전에 열면 "없어요"·끝없는 로딩 대신 로그인으로 안내한다.
 * 로그인이 끝나 저절로 로그아웃된 뒤 알림톡·북마크로 들어온 손님이 예약이 사라진 줄 알지 않게(12-23 검토).
 * 로그인 창을 닫고 돌아오면 같은 화면이 그대로 열린다.
 */
export function LoginGate({
  message,
  entryPoint,
  header,
  children,
}: {
  message: string;
  entryPoint: LoginEntryPoint;
  /** 머리줄이 children 안에 있는 화면은 로그인 전에 보일 머리줄을 넘긴다 */
  header?: ReactNode;
  children: ReactNode;
}) {
  const hydrated = useAuthHasHydrated();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openLoginSheet = useLoginSheetStore((s) => s.openLoginSheet);

  // 첫 HTML이 빈 화면이 되지 않게 머리줄은 먼저 그린다
  if (!hydrated) return header ? <div>{header}</div> : null;
  if (isAuthenticated) return <>{children}</>;
  return (
    <div>
      {header}
      <div className="flex min-h-[calc(100dvh-52px)] flex-col items-center justify-center gap-[16px] px-[20px] pb-[52px]">
        <p className="text-center text-sm text-gray-700">{message}</p>
        <Button size="md" className="px-[20px]" onClick={() => openLoginSheet(entryPoint)}>
          로그인 / 회원가입
        </Button>
      </div>
    </div>
  );
}
