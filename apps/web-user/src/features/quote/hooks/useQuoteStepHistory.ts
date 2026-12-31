"use client";

import { useEffect, useRef } from "react";

const STATE_KEY = "picakeQuoteStep";

/** 방문 기록 한 칸에 적어 두는 값 */
interface StepEntry {
  step: number;
  /** 이 칸 밑으로 이어진 단계 칸 수(요청서를 연 칸이 0) */
  below: number;
  /** 새 탭·공유 링크로 요청서부터 열려 그 앞에 돌아갈 곳이 없는지 */
  noWayBack: boolean;
}

const readEntry = (state: unknown = window.history.state): StepEntry | undefined =>
  (state as Record<string, StepEntry> | null)?.[STATE_KEY];

const firstEntry = (step: number): StepEntry => ({
  step,
  below: 0,
  noWayBack: window.history.length === 1,
});

const writeEntry = (how: "pushState" | "replaceState", entry: StepEntry) =>
  window.history[how]({ ...window.history.state, [STATE_KEY]: entry }, "");

interface Options {
  /** 쓰던 요청서를 읽고 입구 값까지 넣었는지 */
  ready: boolean;
  /** 지금 보이는 단계 */
  step: number;
  /** 보여 줄 단계(이 가게에만이면 1·4·5·6) */
  order: number[];
  /** 돌아온 칸의 단계를 보여 준다 */
  onArrive: (step: number, info: { animated: boolean }) => void;
}

/**
 * 견적 요청서의 단계마다 방문 기록을 한 칸 남긴다. 휴대폰 뒤로 단추·아이폰에서 밀어서 뒤로가 요청서를 통째로 나가지 않고
 * 앞 단계로 간다(2026-12-31 — 쓰다가 뒤로를 누른 손님 둘이 화면째 나가 그대로 떠났다). 머리글 화살표도 같은 칸을 되돌아가
 * 뒤로 단추와 늘 같은 곳으로 간다.
 *
 * 로그인하고 돌아왔거나 "이어 쓰기"로 연 요청서는 앞 단계 칸이 없다. 그때 뒤로 단추는 들어온 화면으로, 화살표는 앞 단계로 간다
 */
export function useQuoteStepHistory({ ready, step, order, onArrive }: Options) {
  /** 되돌아간 칸에서 할 일. 비어 있으면 그 칸의 단계를 보여 준다 */
  const arriveRef = useRef<(() => void) | null>(null);
  const onArriveRef = useRef(onArrive);
  onArriveRef.current = onArrive;

  // 처음 연 칸, 그리고 새로 쓰기처럼 단계만 바뀐 칸에 지금 단계를 적는다
  useEffect(() => {
    if (!ready) return;
    const entry = readEntry();
    if (entry?.step !== step) writeEntry("replaceState", { ...(entry ?? firstEntry(step)), step });
  }, [ready, step]);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const run = arriveRef.current;
      arriveRef.current = null;
      const entry = readEntry(e.state);
      // 요청서를 떠나는 중
      if (!entry) return;
      if (run) run();
      // 아이폰은 밀 때 화면이 이미 움직였다
      else
        onArriveRef.current(entry.step, {
          animated: (e as { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true,
        });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  /** 방문 기록을 `count`칸 되돌린 뒤 할 일을 한다. 되돌릴 칸이 없으면 바로 */
  const rewind = (count: number, then: () => void) => {
    if (count <= 0) return then();
    arriveRef.current = then;
    window.history.go(-count);
  };

  return {
    /** 다음 단계로 */
    push: (to: number) => {
      const entry = readEntry() ?? firstEntry(step);
      writeEntry("pushState", { ...entry, step: to, below: entry.below + 1 });
      onArriveRef.current(to, { animated: false });
    },
    /** 앞 단계로(화살표·"고치기"). 지나온 칸만큼 방문 기록도 되돌린다 */
    backTo: (to: number) => {
      const steps = order.indexOf(step) - order.indexOf(to);
      rewind(Math.min(steps, readEntry()?.below ?? 0), () =>
        onArriveRef.current(to, { animated: false }),
      );
    },
    /** 요청서를 연 칸까지 되돌린 뒤 나간다(보낸 뒤 뒤로 가면 빈 요청서가 나오지 않게) */
    leave: (then: (info: { noWayBack: boolean }) => void) => {
      const entry = readEntry() ?? firstEntry(step);
      rewind(entry.below, () => then({ noWayBack: entry.noWayBack }));
    },
  };
}
