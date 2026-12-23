"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/apps/web-user/common/components/icons";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { navigateBack } from "@/apps/web-user/common/utils/navigate-back.util";
import { LoginGate } from "@/apps/web-user/features/auth/components/LoginGate";

/** 채팅은 로그인이 필요하다. 로그인 창을 닫고 돌아오면 같은 화면(방)이 그대로 열린다 */
export function ChatLoginGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <LoginGate
      message="로그인하면 사장님과 채팅할 수 있어요"
      entryPoint="chat"
      header={
        <header className="sticky top-0 z-10 flex h-[52px] items-center bg-white px-[16px]">
          <button
            type="button"
            aria-label="뒤로"
            onClick={() => navigateBack(router, { fallbackPath: PATHS.HOME })}
          >
            <Icon name="chevronLeft" width={24} height={24} />
          </button>
          <span className="flex-1 text-center text-sm font-bold text-gray-900">채팅</span>
          <span className="w-[24px]" />
        </header>
      }
    >
      {children}
    </LoginGate>
  );
}
