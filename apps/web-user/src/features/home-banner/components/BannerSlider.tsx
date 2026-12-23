"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { FadeInImage } from "@/apps/web-user/common/components/motion/FadeInImage";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import { Pagination, Autoplay } from "swiper/modules";
import { useHomeBanners } from "@/apps/web-user/features/home-banner/hooks/queries/useHomeBanners";
import type {
  HomeBanner,
  HomeBannerImageAlign,
} from "@/apps/web-user/features/home-banner/types/home-banner.type";
import { Skeleton } from "@/apps/web-user/common/components/skeleton/Skeleton";
import { resolveBannerLink } from "@/apps/web-user/features/home-banner/utils/banner-link.util";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { openWebOutside } from "@/apps/web-user/common/utils/external-link.util";

/** 정렬값 → object-position (이미지가 화면보다 넓을 때 잘리는 방향 제어) */
const ALIGN_OBJECT_POSITION: Record<HomeBannerImageAlign, string> = {
  LEFT: "left center",
  CENTER: "center center",
  RIGHT: "right center",
};

function updateBullets(bullets: HTMLElement[], activeIndex: number) {
  bullets.forEach((bullet, i) => {
    const dist = Math.abs(i - activeIndex);
    if (dist > 3) {
      bullet.style.display = "none";
    } else {
      bullet.style.display = "inline-block";
      if (i === activeIndex) {
        bullet.style.width = "10px";
        bullet.style.height = "12px";
        bullet.style.borderRadius = "0";
        bullet.style.backgroundImage = "url('/images/banner/bullet_on.png')";
      } else {
        const size = dist <= 1 ? 8 : dist === 2 ? 6 : 4;
        bullet.style.width = `${size}px`;
        bullet.style.height = `${size}px`;
        bullet.style.borderRadius = "50%";
        bullet.style.backgroundImage = "url('/images/banner/bullet_off.png')";
      }
    }
  });
}

function BannerSlideImage({
  src,
  alt,
  align,
  priority,
}: {
  src: string;
  alt: string;
  align: HomeBannerImageAlign;
  priority?: boolean;
}) {
  // 첫 장은 첫 화면에서 가장 큰 그림이라 서서히 나타나게 하지 않는다(나타나는 0.2초가 그대로 늦어짐)
  const ImageTag = priority ? Image : FadeInImage;
  return (
    <ImageTag
      src={src}
      alt={alt}
      fill
      className="object-cover"
      style={{ objectPosition: ALIGN_OBJECT_POSITION[align] }}
      priority={priority}
      // Next는 priority만으로 "먼저 받기"를 붙이지 않는다. 첫 장이 홈에서 가장 큰 그림이라 다른 사진보다 먼저
      fetchPriority={priority ? "high" : undefined}
      sizes="100vw"
    />
  );
}

export default function BannerSlider({
  initialBanners,
  onActiveChange,
}: {
  initialBanners?: HomeBanner[];
  /** 보이는 배너가 바뀔 때(처음 포함). 홈 맨 위 줄·탭 바탕이 그 배너의 맨 위 색을 따라간다(12-06) */
  onActiveChange?: (banner: HomeBanner) => void;
}) {
  const { data: banners = [], isLoading } = useHomeBanners(initialBanners);
  // 서버가 첫 HTML에 넣은 목록(최대 1분 전)을 화면이 새로 받으면 지금 배너의 색도 새 목록 것으로
  // (배포 직후처럼 첫 목록에는 색이 비어 있다가 새 목록에 채워져 오는 때 — 다음 장으로 넘어갈 때까지 흰색으로 남지 않게)
  const swiperRef = useRef<SwiperInstance | null>(null);
  const onActiveChangeRef = useRef(onActiveChange);
  onActiveChangeRef.current = onActiveChange;
  useEffect(() => {
    const swiper = swiperRef.current;
    const active = swiper ? banners[swiper.realIndex] : undefined;
    if (active) onActiveChangeRef.current?.(active);
  }, [banners]);

  if (isLoading) {
    return (
      <div className="h-[280px]">
        <Skeleton className="h-full w-full" />
      </div>
    );
  }

  if (banners.length === 0) {
    return <div className="h-[280px]" aria-hidden />;
  }

  return (
    <div className="h-[280px] bg-gray-50">
      <Swiper
        modules={[Pagination, Autoplay]}
        pagination={{
          clickable: true,
          renderBullet: (index: number, className: string) => {
            return `<span class="${className}" data-index="${index}"></span>`;
          },
        }}
        autoplay={{ delay: 3000, disableOnInteraction: false }}
        loop={banners.length > 1}
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
        }}
        onSlideChange={(swiper) => {
          const active = banners[swiper.realIndex];
          if (active) onActiveChange?.(active);
          const bullets = swiper.pagination.bullets;
          if (!bullets) return;
          updateBullets(bullets as unknown as HTMLElement[], swiper.realIndex);
        }}
        onAfterInit={(swiper) => {
          const active = banners[swiper.realIndex];
          if (active) onActiveChange?.(active);
          // "동작 줄이기"를 켠 사람에게는 저절로 넘기지 않는다(디자인 기준 "동작 줄이기면 fade만", 2026-11-28 결정 6-10)
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
            swiper.autoplay?.stop();
          const bullets = swiper.pagination.bullets;
          if (!bullets) return;
          updateBullets(bullets as unknown as HTMLElement[], swiper.realIndex);
        }}
        className="h-full [&_.swiper-pagination]:!bottom-[42px] [&_.swiper-pagination-bullet]:opacity-100 [&_.swiper-pagination-bullet]:transition-all [&_.swiper-pagination-bullet]:duration-base [&_.swiper-pagination-bullet]:[filter:drop-shadow(0px_2px_7px_rgba(0,0,0,0.45))] [&_.swiper-pagination-bullet]:bg-[length:100%_100%] [&_.swiper-pagination-bullet]:bg-no-repeat [&_.swiper-pagination-bullet]:[background-color:transparent]"
      >
        {banners.map((banner, idx) => {
          const slideContent = (
            <BannerSlideImage
              src={banner.imageUrl}
              alt={`배너 ${idx + 1}`}
              align={banner.imageAlign ?? "CENTER"}
              priority={idx === 0}
            />
          );

          const link = banner.linkUrl ? resolveBannerLink(banner.linkUrl) : null;
          // 배너 누름 기록(2026-11-28 결정 25번)
          const onBannerClick = () =>
            trackEvent("engage_home_banner", { banner_id: String(banner.id), position: idx });

          return (
            <SwiperSlide key={banner.id}>
              {link ? (
                link.kind === "external" ? (
                  // 바깥 주소: 앱이면 휴대폰이 연다(앱 안 웹뷰는 새 창도 같은 화면이라 주소창 없이 열렸다, 12-23)
                  <a
                    href={link.href}
                    onClick={(event) => {
                      onBannerClick();
                      event.preventDefault();
                      openWebOutside(link.href);
                    }}
                    className="relative block h-full w-full"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {slideContent}
                  </a>
                ) : link.kind === "page" ? (
                  // 우리 사이트 주소는 같은 창에서(손님 앱 웹뷰 밖으로 나가지 않게) — resolveBannerLink
                  <a
                    href={link.href}
                    onClick={onBannerClick}
                    className="relative block h-full w-full"
                  >
                    {slideContent}
                  </a>
                ) : (
                  <Link
                    href={link.href}
                    onClick={onBannerClick}
                    className="relative block h-full w-full"
                  >
                    {slideContent}
                  </Link>
                )
              ) : (
                <div className="relative h-full w-full">{slideContent}</div>
              )}
            </SwiperSlide>
          );
        })}
      </Swiper>
    </div>
  );
}
