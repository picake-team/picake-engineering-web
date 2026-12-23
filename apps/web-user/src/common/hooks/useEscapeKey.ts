"use client";

import { useEffect, useRef } from "react";

/** 열려 있는 동안 키보드 Esc로 닫기(PC). 공용 창(BottomSheet·Modal)에는 이미 있어, 직접 그린 창·사진 보기에서만 쓴다 */
export function useEscapeKey(active: boolean, onEscape: () => void) {
  const handler = useRef(onEscape);
  handler.current = onEscape;
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // 한글을 조합하다 누른 Esc는 조합 취소라 창을 닫지 않는다
      if (e.key === "Escape" && !e.isComposing) handler.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [active]);
}
