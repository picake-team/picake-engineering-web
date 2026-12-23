"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { DragScrollRow } from "@/apps/web-user/common/components/lists/DragScrollRow";
import { FadeInImage } from "@/apps/web-user/common/components/motion/FadeInImage";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import {
  designDetailHref,
  designImageSrc,
  designQuoteHref,
  getDesign,
} from "@/apps/web-user/features/design/utils/design.util";

/**
 * 홈 "케이크 디자인" 매거진 칸(기획 I-112 ①): 세로 사진 카드를 넘긴다.
 * 카드는 디자인 상세로, 카드 아래 흰 글씨 "이 디자인으로 견적 받기"는 바로 견적 요청서로 간다.
 * 2026-12-06 운영자: 카드를 238×334 정도로 줄이고(2번) 아래 흰 칸 대신 흰 글씨 한 줄(2-D).
 * 같은 날 밤 "조금만 줄여줘": 폭 58vw(최대 240) → 53vw(최대 220). 아이폰 390 226 → 207, 플립6 411 238 → 218.
 * 12-13 "조금만 더 작게": 어느 폭에서나 200×280(390 207 → 200, 411 218 → 200, 430 위 · PC 220 → 200, 320 · 360은 그대로).
 * 200이 바닥인 까닭: 줄 끝 견적 카드 부제("사진만 올리면 근처 가게 견적이 와요" 한 줄 170.6px)가 카드 200(글 칸 172)에서
 * 한 줄로 들어가고, 그 아래(190 · 196)에서는 "와요"만 다음 줄로 넘어가 "견적 받기"에 붙는다(12-13 staging에서 확인).
 * 사진 카드 제목 · 부제는 186까지 두 줄 · 한 줄 그대로
 */
export function DesignMagazineSection({
  designIds,
  title = "케이크 디자인",
  tail,
}: {
  designIds: string[];
  /** 칸 제목(홈 새 화면 시안: "이런 디자인은 어떠세요?") */
  title?: React.ReactNode;
  /** 카드 줄 맨 끝에 붙일 카드(같은 크기 틀 안에 그린다. 홈 새 화면 시안의 견적 카드) */
  tail?: React.ReactNode;
}) {
  // 시즌(크리스마스 12월 25일까지)은 서버에서 정해 넘긴다(서버 그림과 휴대폰 그림이 어긋나지 않게)
  const designs = useMemo(
    () => designIds.map((id) => getDesign(id)).filter((d) => d !== null),
    [designIds],
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  // 화면에 처음 보일 때 한 번
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          trackEvent("view_design_magazine");
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    if (!card) return;
    const step = card.offsetWidth + 12;
    setActive(Math.min(designs.length - 1, Math.max(0, Math.round(el.scrollLeft / step))));
  };

  if (designs.length === 0) return null;

  return (
    <section ref={sectionRef} className="pb-[4px] pt-[28px]">
      <div className="flex items-center justify-between px-5">
        <h2 className="text-xl font-bold text-gray-900">{title}</h2>
        <Link href="/search?tab=design" className="text-sm text-gray-500">
          더 보기 ›
        </Link>
      </div>
      <DragScrollRow
        rowRef={scrollRef}
        onScroll={onScroll}
        // 첫 카드는 제목과 같은 왼쪽 20px에서 시작하고 다음 카드가 오른쪽에 보인다(2026-11-29: 가운데 맞춤이라 첫 카드 왼쪽이 비어 제목과 어긋나던 것)
        className="mt-[16px] snap-x snap-mandatory scroll-px-5 gap-[12px] px-5 pb-[10px] pt-[4px]"
      >
        {designs.map((d, i) => (
          <div
            key={d.id}
            className="relative aspect-[5/7] w-[200px] shrink-0 snap-start overflow-hidden rounded-2xl bg-gray-50 shadow-[0_6px_18px_rgba(0,0,0,0.12)]"
          >
            <Link href={designDetailHref(d.id, "home")} className="absolute inset-0">
              <FadeInImage
                src={designImageSrc(d.image.file)}
                alt={d.name}
                fill
                priority={i === 0}
                sizes="200px"
                className="object-cover"
              />
              <span className="absolute inset-0 bg-black/25" />
              <span className="absolute right-[10px] top-[10px] rounded-full bg-white/85 px-[7px] py-[2px] text-2xs font-semibold text-gray-900">
                참고 사진
              </span>
              <span className="absolute left-[16px] right-[56px] top-[18px] text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.35)]">
                <span className="block whitespace-pre-line text-xl font-bold leading-[1.3]">
                  {d.magazine?.title}
                </span>
                {/* 부제는 "참고 사진" 알약 아래라 카드 오른쪽 16까지 쓴다(320·360에서 "요"만 다음 줄로 가던 것) */}
                <span className="-mr-[40px] mt-[6px] block break-keep text-2sm">
                  {d.magazine?.subtitle}
                </span>
              </span>
            </Link>
            <Link
              href={designQuoteHref([d.id])}
              onClick={() =>
                trackEvent("request_design_quote", { design_id: d.id, entry_point: "home" })
              }
              // 글씨는 카드 왼쪽 16·아래 14에 두고, 누르는 곳은 둘레 여백까지(높이 46)
              className="press absolute bottom-0 left-0 flex items-center gap-[4px] px-[16px] pb-[14px] pt-[12px] text-sm font-bold text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.45)]"
            >
              이 디자인으로 견적 받기
              <span aria-hidden>›</span>
            </Link>
          </div>
        ))}
        {tail && (
          <div className="relative aspect-[5/7] w-[200px] shrink-0 snap-start overflow-hidden rounded-2xl shadow-[0_6px_18px_rgba(0,0,0,0.12)]">
            {tail}
          </div>
        )}
      </DragScrollRow>
      <div className="mt-[10px] flex justify-center gap-[7px]" aria-hidden>
        {designs.map((d, i) => (
          <span
            key={d.id}
            className={`h-[7px] w-[7px] rounded-full ${i === active ? "bg-primary" : "bg-gray-200"}`}
          />
        ))}
      </div>
    </section>
  );
}
