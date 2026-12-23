"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import clsx from "clsx";

/**
 * 사진이 오면 0.2초 동안 부드럽게 나타나는 next/image(공용 움직임 값 base·enter).
 * 오기 전에는 감싼 칸의 회색 바탕이 보이게 둔다(감싼 칸에 bg-gray-50 등).
 * 동작 줄이기면 바로 보인다.
 * 화면을 열자마자 보이는 사진(priority)은 서버가 그린 그대로 바로 보인다 — 숨겨 두면 사진이 이미 와 있어도 스크립트가
 * 준비될 때까지 안 보여, 느린 휴대폰에서 디자인 화면의 첫 사진이 몇 초 늦었다(12-23 검토)
 */
export function FadeInImage({ className, onLoad, alt, ...props }: ImageProps) {
  const [loaded, setLoaded] = useState(false);
  if (props.priority) {
    return (
      <Image fetchPriority="high" {...props} alt={alt} className={className} onLoad={onLoad} />
    );
  }
  return (
    <Image
      {...props}
      alt={alt}
      className={clsx(
        className,
        "transition-opacity duration-base ease-enter motion-reduce:transition-none",
        loaded ? "opacity-100" : "opacity-0",
      )}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
    />
  );
}
