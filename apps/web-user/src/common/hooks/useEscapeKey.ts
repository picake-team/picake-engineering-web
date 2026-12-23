"use client";

import { useEffect, useRef } from "react";

type CloseRef = { current: () => void };

/** 지금 열려 있는 창들의 닫기(연 차례대로) */
const opened: CloseRef[] = [];

/** 창 위에 창이 열려 있으면 Esc 한 번에 맨 위 창 하나만 닫는다. 한글을 조합하다 누른 Esc는 조합 취소라 닫지 않는다 */
function closeTop(e: KeyboardEvent) {
  if (e.key === "Escape" && !e.isComposing) opened[opened.length - 1]?.current();
}

/** 창을 맨 위에 올린다. @returns 창이 닫힐 때 부를 함수 */
export function pushEscape(close: CloseRef): () => void {
  if (opened.length === 0) document.addEventListener("keydown", closeTop);
  opened.push(close);
  return () => {
    const at = opened.indexOf(close);
    if (at >= 0) opened.splice(at, 1);
    if (opened.length === 0) document.removeEventListener("keydown", closeTop);
  };
}

/**
 * 열려 있는 동안 키보드 Esc로 닫기(PC). 새로 만드는 창·사진 보기는 keydown을 직접 걸지 말고 이것을 쓴다 —
 * 전에는 창마다 따로 들어서, 창 위에 뜬 안내를 Esc로 닫으면 아래 창(고르던 동네·후기 목록)까지 같이 닫혔다(12-23 검토)
 */
export function useEscapeKey(active: boolean, onEscape: () => void) {
  const close = useRef(onEscape);
  close.current = onEscape;
  useEffect(() => (active ? pushEscape(close) : undefined), [active]);
}
