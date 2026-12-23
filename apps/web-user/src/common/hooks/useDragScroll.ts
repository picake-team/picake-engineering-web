"use client";

import { useRef, useState, type RefObject } from "react";

/** 이만큼 넘게 끌어야 "끈 것"으로 본다(그 안은 그냥 누른 것) */
const DRAG_THRESHOLD_PX = 5;
/** 놓은 뒤 가까운 칸에 멈추는 움직임이 끝나기를 기다리는 한도(scrollend가 없는 브라우저) */
const SETTLE_MS = 500;

/** 지금 자리에서 가장 가까운 "칸이 멈추는 자리"(scroll-snap-align: start인 칸들). 없으면 null */
export function nearestSnapLeft(
  current: number,
  starts: number[],
  max: number,
  scrollPadding = 0,
): number | null {
  if (!starts.length) return null;
  const stops = starts.map((s) => Math.min(max, Math.max(0, s - scrollPadding)));
  return stops.reduce((best, s) => (Math.abs(s - current) < Math.abs(best - current) ? s : best));
}

/**
 * 가로로 넘기는 줄을 PC에서 마우스로 끌어 넘기게 한다(손가락·트랙패드는 원래대로 스크롤).
 * 끌고 난 직후의 클릭은 칸 이동으로 치지 않는다(캡처 단계에서 막음).
 * 칸마다 멈추는 줄(scroll-snap)은 끄는 동안만 멈춤을 풀고, 놓으면 가까운 칸으로 부드럽게 간다.
 */
export function useDragScroll<T extends HTMLElement = HTMLDivElement>(
  outerRef?: RefObject<T | null>,
) {
  const ownRef = useRef<T>(null);
  const ref = outerRef ?? ownRef;
  const drag = useRef({ isDown: false, hasDragged: false, startX: 0, scrollLeft: 0 });
  /** 끄는 동안 풀어 둔 칸 멈춤(scroll-snap). stop은 가까운 칸으로 가던 움직임을 그만 기다리기 */
  const heldSnap = useRef<{ before: string; stop?: () => void } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const releaseSnap = () => {
    const el = ref.current;
    if (!el || heldSnap.current || getComputedStyle(el).scrollSnapType === "none") return;
    heldSnap.current = { before: el.style.scrollSnapType };
    el.style.scrollSnapType = "none";
  };

  /** 놓은 자리에서 가까운 칸으로 부드럽게 간 뒤 멈춤을 되돌린다(바로 되돌리면 툭 튄다) */
  const settle = () => {
    const el = ref.current;
    const held = heldSnap.current;
    if (!el || !held) return;
    const restore = () => {
      held.stop?.();
      el.style.scrollSnapType = held.before;
      heldSnap.current = null;
    };
    const origin = el.getBoundingClientRect().left - el.scrollLeft;
    const starts = Array.from(el.children)
      .filter((c) => getComputedStyle(c).scrollSnapAlign.includes("start"))
      .map((c) => c.getBoundingClientRect().left - origin);
    const left = nearestSnapLeft(
      el.scrollLeft,
      starts,
      el.scrollWidth - el.clientWidth,
      parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0,
    );
    if (left === null || Math.abs(left - el.scrollLeft) < 1) {
      restore();
      return;
    }
    // 손으로 끈 마지막 움직임의 scrollend가 바로 뒤따라 올 수 있어, 그 칸에 닿은 scrollend에서만 되돌린다
    const onScrollEnd = () => {
      if (Math.abs(el.scrollLeft - left) < 1) restore();
    };
    const timer = setTimeout(restore, SETTLE_MS);
    el.addEventListener("scrollend", onScrollEnd);
    held.stop = () => {
      clearTimeout(timer);
      el.removeEventListener("scrollend", onScrollEnd);
    };
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left, behavior: calm ? "auto" : "smooth" });
  };

  const onMouseDown = (e: React.MouseEvent) => {
    // 왼쪽 버튼만(오른쪽 클릭 메뉴가 mouseup을 가져가면 누르지 않았는데 줄이 따라온다)
    if (e.button !== 0) return;
    // 가까운 칸으로 가던 중에 다시 잡으면 그 움직임은 그만둔다(놓을 때 다시 맞춘다)
    heldSnap.current?.stop?.();
    drag.current.isDown = true;
    drag.current.hasDragged = false;
    drag.current.startX = e.pageX - (ref.current?.offsetLeft ?? 0);
    drag.current.scrollLeft = ref.current?.scrollLeft ?? 0;
    setIsDragging(true);
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!drag.current.isDown) return;
    // 줄 밖에서 버튼을 놓고 돌아온 경우
    if (!(e.buttons & 1)) {
      onMouseUp();
      return;
    }
    e.preventDefault();
    const x = e.pageX - (ref.current?.offsetLeft ?? 0);
    const walk = x - drag.current.startX;
    if (Math.abs(walk) > DRAG_THRESHOLD_PX) {
      drag.current.hasDragged = true;
      releaseSnap();
    }
    if (ref.current) ref.current.scrollLeft = drag.current.scrollLeft - walk;
  };

  const onMouseUp = () => {
    if (!drag.current.isDown) return;
    drag.current.isDown = false;
    setIsDragging(false);
    settle();
  };

  const onClickCapture = (e: React.MouseEvent) => {
    // 키보드 Enter로 누른 클릭(detail 0)은 막지 않는다(줄 밖에서 놓아 hasDragged가 남아 있어도)
    if (!drag.current.hasDragged || e.detail === 0) return;
    // 링크의 기본 이동까지 막아야 끌고 놓은 칸으로 넘어가지 않는다
    e.preventDefault();
    e.stopPropagation();
    // 한 번만 막는다(다음 키보드 Enter 같은 클릭은 그대로)
    drag.current.hasDragged = false;
  };

  return {
    ref,
    isDragging,
    dragProps: {
      onMouseDown,
      onMouseMove,
      onMouseUp,
      onMouseLeave: onMouseUp,
      onClickCapture,
      // 사진·링크를 브라우저가 따로 끌어 가지 않게(유령 그림 대신 줄이 넘어가게)
      onDragStart: (e: React.DragEvent) => e.preventDefault(),
    },
  };
}
