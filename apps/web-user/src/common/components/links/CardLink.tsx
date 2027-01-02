import type { ReactNode } from "react";
import Link from "next/link";

/**
 * 카드 전체를 누르게 하는 링크: 이름 글자가 링크이고 ::after가 카드를 덮는다.
 * 카드 바깥 칸은 `relative`로 두고, 카드 안 다른 버튼(하트·가게)은 `z-[2]`로 이 링크 위에 놓는다(링크 안에는 버튼을 넣을 수 없다).
 * 누르면 옮겨 가는 칸(div + router.push) 대신 주소가 있는 진짜 링크라, 검색엔진·AI가 케이크를 찾아가고 PC에서 새 탭으로도 열린다
 * (2027-01-02 — 가게 화면의 케이크 14개 주소를 검색엔진이 하나도 읽지 못했다).
 * 미리 받기는 카드가 보일 때 `usePrefetchOnVisible`이 한다.
 */
export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="after:absolute after:inset-0 after:z-[1] after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2"
    >
      {children}
    </Link>
  );
}
