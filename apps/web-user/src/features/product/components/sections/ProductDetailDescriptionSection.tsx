"use client";

import type { MouseEvent } from "react";
import DOMPurify from "isomorphic-dompurify";
import { openExternalUrl } from "@/apps/web-user/common/utils/external-link.util";
import { ProductDetailSubTitle } from "../common/ProductDetailSubTitle";

interface ProductDetailDescriptionSectionProps {
  detailDescription?: string;
  /** 사장님이 모든 상품에 같이 보이게 적은 안내(보관·예약 방법 등). 설명이 없는 상품에도 보인다 */
  storeProductGuide?: string | null;
}

/**
 * 사장님이 쓴 설명 HTML(편집기 Quill: 제목·굵게·정렬·색·링크·사진)에 없는 입력 칸·버튼·style 태그는 지운다.
 * 사장님 API로 아무 HTML이나 넣을 수 있어, 앱 안(주소창 없음)에서 우리 화면처럼 보이는 가짜 입력 칸을 막는다(12-22 검토)
 */
const DESCRIPTION_SANITIZE = {
  FORBID_TAGS: ["form", "input", "button", "textarea", "select", "option", "style"],
};

export function ProductDetailDescriptionSection({
  detailDescription,
  storeProductGuide,
}: ProductDetailDescriptionSectionProps) {
  const guide = storeProductGuide?.trim();
  if (!detailDescription && !guide) {
    return null;
  }

  const sanitizedDescription = detailDescription
    ? DOMPurify.sanitize(detailDescription, DESCRIPTION_SANITIZE)
    : "";

  // 설명 속 웹 링크는 우리 화면 밖이라 앱에서는 휴대폰 브라우저로, 브라우저에서는 새 탭으로 연다
  // (앱 안 웹뷰는 주소창이 없어 바깥 페이지가 우리 화면처럼 보였다, 12-22 검토)
  const openLinksOutside = (event: MouseEvent<HTMLDivElement>) => {
    const anchor = (event.target as HTMLElement).closest("a");
    if (!anchor || !event.currentTarget.contains(anchor)) return;
    const href = anchor.getAttribute("href") ?? "";
    if (!/^https?:\/\//i.test(href)) return;
    event.preventDefault();
    void openExternalUrl(href).catch(() => {});
  };

  return (
    <div className="flex flex-col gap-[24px]">
      {sanitizedDescription && (
        <div>
          <ProductDetailSubTitle>상품 상세 설명</ProductDetailSubTitle>
          <div
            onClick={openLinksOutside}
            dangerouslySetInnerHTML={{ __html: sanitizedDescription }}
          />
        </div>
      )}
      {guide && (
        <div>
          <ProductDetailSubTitle>주문 안내</ProductDetailSubTitle>
          <p className="whitespace-pre-line break-words">{guide}</p>
        </div>
      )}
    </div>
  );
}
