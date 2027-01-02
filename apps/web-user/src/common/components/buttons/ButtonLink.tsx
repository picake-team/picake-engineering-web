import Link from "next/link";
import type { ReactNode } from "react";
import {
  buttonClassName,
  type ButtonSize,
  type ButtonVariant,
} from "@/apps/web-user/common/components/buttons/Button";

/**
 * 다른 화면으로 가는 버튼. 모양은 Button과 같고 진짜 링크(<a href>)라, 검색·AI가 그 화면을 찾고 새 탭으로도 열 수 있다.
 * 누르면 일이 일어나는 버튼(보내기·저장)은 Button을 쓴다
 */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "lg",
  onClick,
}: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 옮겨 가는 것과 함께 할 일(세기 등) */
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`${buttonClassName(variant, size)} flex items-center justify-center`}
    >
      {children}
    </Link>
  );
}
