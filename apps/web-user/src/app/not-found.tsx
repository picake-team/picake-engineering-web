import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/apps/web-user/common/components/fallbacks/EmptyState";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";

// 검색 제외(noindex)는 Next가 404에 스스로 붙인다
export const metadata: Metadata = { title: "페이지를 찾을 수 없어요" };

/**
 * 없는 주소(오타·지워진 옛 주소, 지워진 케이크 디자인). Next 기본 404는 영어("This page could not be found.")이고
 * 홈으로 갈 길이 없어서, 다른 "찾을 수 없어요" 빈 화면과 같은 모양에 동네 빈 화면(RegionEmptyState)과 같은 버튼을 둔다(12-22 검토).
 */
export default function NotFound() {
  return (
    <EmptyState message="페이지를 찾을 수 없어요." fill>
      <Link
        href={PATHS.HOME}
        className="press mt-4 flex h-10 items-center rounded-full border border-gray-100 px-4 text-sm font-bold text-gray-900"
      >
        홈으로 가기
      </Link>
    </EmptyState>
  );
}
