"use client";

import { useEffect, useRef } from "react";

type CloseRef = { current: () => void };

/** 지금 열려 있는 창들의 닫기(연 차례대로) */
const opened: CloseRef[] = [];

/** 맨 위 창을 닫는다. @returns 닫을 창이 있었는지 */
export function closeTop(): boolean {
  const top = opened[opened.length - 1];
  top?.current();
  return top !== undefined;
}

/** 창 위에 창이 열려 있으면 Esc 한 번에 맨 위 창 하나만 닫는다. 한글을 조합하다 누른 Esc는 조합 취소라 닫지 않는다 */
function onKeyDown(e: KeyboardEvent) {
  if (e.key === "Escape" && !e.isComposing) closeTop();
}

/** 브라우저의 화면 이동 알림(Navigation API). TypeScript에 아직 없어 쓰는 것만 적는다 */
interface NavigationLike extends EventTarget {
  currentEntry: { index: number } | null;
}
interface NavigateEventLike extends Event {
  navigationType: string;
  /** 손님이 누른 뒤로만 true. 코드가 부른 `router.back()`은 false */
  userInitiated: boolean;
  destination: { index: number };
}

/**
 * 크롬 계열(안드로이드 브라우저·앱·카톡 안 브라우저, PC 크롬·엣지·웨일)만. 사파리는 붙잡은 다음 뒤로가
 * 두 칸을 가서 뺐다(WebKit 26.5, 2026-12-23 시험). 없으면 예전처럼 화면이 뒤로 간다
 */
function chromiumNavigation(): NavigationLike | undefined {
  if (typeof window === "undefined" || !/Chrome\//.test(navigator.userAgent)) return undefined;
  return (window as { navigation?: NavigationLike }).navigation;
}

/**
 * 손님이 뒤로 단추를 누르면 화면을 나가지 않고 맨 위 창만 닫는다. 방문 기록에 칸을 넣지 않아 화면 이동과 부딪히지 않는다.
 * 창을 닫지 못하는 때에도 갇히지 않는다 — 브라우저가 한 번만 붙잡게 해, 화면을 누르지 않고 한 번 더 누르면 뒤로 간다.
 * 안드로이드 앱을 막 켠 첫 화면은 뒤로 갈 기록이 없어 이 알림이 안 온다 — 그때는 앱이 `on("back")`으로 묻는다(webview.bridge)
 */
function onNavigate(event: Event) {
  const e = event as NavigateEventLike;
  const here = chromiumNavigation()?.currentEntry?.index ?? -1;
  const isBack = e.navigationType === "traverse" && e.destination.index < here;
  if (!isBack || !e.userInitiated || !e.cancelable) return;
  e.preventDefault();
  closeTop();
}

/** 창을 맨 위에 올린다. @returns 창이 닫힐 때 부를 함수 */
export function pushEscape(close: CloseRef): () => void {
  if (opened.length === 0) {
    document.addEventListener("keydown", onKeyDown);
    chromiumNavigation()?.addEventListener("navigate", onNavigate);
  }
  opened.push(close);
  return () => {
    const at = opened.indexOf(close);
    if (at >= 0) opened.splice(at, 1);
    if (opened.length === 0) {
      document.removeEventListener("keydown", onKeyDown);
      chromiumNavigation()?.removeEventListener("navigate", onNavigate);
    }
  };
}

/**
 * 열려 있는 동안 키보드 Esc(PC)와 뒤로 단추(크롬 계열)로 닫기. 새로 만드는 창·사진 보기는 keydown을 직접 걸지 말고
 * 이것을 쓴다 — 전에는 창마다 따로 들어서, 창 위에 뜬 안내를 Esc로 닫으면 아래 창(고르던 동네·후기 목록)까지 같이
 * 닫혔고(12-23 검토), 뒤로를 누르면 창째로 화면을 나가 고르던 것이 사라졌다(12-31)
 */
export function useEscapeKey(active: boolean, onEscape: () => void) {
  const close = useRef(onEscape);
  close.current = onEscape;
  useEffect(() => (active ? pushEscape(close) : undefined), [active]);
}
