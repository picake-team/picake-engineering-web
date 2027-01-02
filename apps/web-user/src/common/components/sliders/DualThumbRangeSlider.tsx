"use client";

import { useState, useEffect, useRef } from "react";

const THUMB_WIDTH_PX = 24;
/** 손가락이 이만큼 움직이기 전에 떼면 누른 것, 그 뒤에는 옆으로 더 많이 갔을 때만 끄는 것으로 본다 */
const DRAG_START_PX = 6;

const THUMB_CSS = `
  .dual-thumb-range-slider-thumb::-webkit-slider-thumb {
    appearance: none;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 1px solid #D4D4D3;
    background: #FFFFFF;
    box-shadow: 0px 2px 5px 0px #0000000F;
  }
`;

const styles = {
  label:
    "absolute whitespace-nowrap text-[13px] font-bold leading-[140%] text-gray-900 -translate-x-1/2 top-0",
  hint: "mt-2 flex justify-between text-xs font-normal leading-[140%] text-gray-400",
} as const;

export interface DualThumbRangeSliderProps {
  /** 스케일 최소값 (정수) */
  min: number;
  /** 스케일 최대값 (정수) */
  max: number;
  /** 현재 최소값 */
  valueMin: number;
  /** 현재 최대값 */
  valueMax: number;
  onMinChange: (value: number) => void;
  onMaxChange: (value: number) => void;
  /** 썸/힌트에 표시할 라벨 포맷 */
  formatLabel: (value: number) => string;
  /** 그룹 aria-label */
  ariaLabel?: string;
  /** 최소 썸 aria-label */
  ariaLabelMin?: string;
  /** 최대 썸 aria-label */
  ariaLabelMax?: string;
  className?: string;
}

export function DualThumbRangeSlider({
  min,
  max,
  valueMin,
  valueMax,
  onMinChange,
  onMaxChange,
  formatLabel,
  ariaLabel = "범위 선택",
  ariaLabelMin = "최솟값",
  ariaLabelMax = "최댓값",
  className = "",
}: DualThumbRangeSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  const dragRef = useRef<{
    pointerId: number;
    thumb: "min" | "max";
    startX: number;
    startY: number;
    dragging: boolean;
  } | null>(null);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTrackWidth(el.offsetWidth));
    ro.observe(el);
    setTrackWidth(el.offsetWidth);
    return () => ro.disconnect();
  }, []);

  const thumbLeftPercent = (value: number): number => {
    const fraction = (value - min) / (max - min);
    if (trackWidth <= 0) return fraction * 100;
    const centerPx = THUMB_WIDTH_PX / 2 + fraction * (trackWidth - THUMB_WIDTH_PX);
    return (centerPx / trackWidth) * 100;
  };

  const clientXToValue = (clientX: number): number => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return min;
    const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(min + fraction * (max - min));
  };

  const thumbAt = (clientX: number): "min" | "max" => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return "min";
    const middle = (thumbLeftPercent(valueMin) + thumbLeftPercent(valueMax)) / 2;
    return clientX - rect.left < (middle / 100) * rect.width ? "min" : "max";
  };

  const moveTo = (thumb: "min" | "max", clientX: number) => {
    const value = clientXToValue(clientX);
    if (thumb === "min") onMinChange(Math.min(value, valueMax));
    else onMaxChange(Math.max(value, valueMin));
  };

  /**
   * 마우스는 누르자마자, 손가락은 옆으로 끌거나 제자리에서 뗄 때만 값을 바꾼다. 위아래로 밀면 화면이 움직이고
   * (touch-action: pan-y) 값은 그대로다 — 손을 대기만 해도 값이 바뀌어, 창을 밀다가 가격이 바뀌었다(2027-01-02)
   */
  const onPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const thumb = thumbAt(e.clientX);
    const dragging = e.pointerType === "mouse";
    dragRef.current = {
      pointerId: e.pointerId,
      thumb,
      startX: e.clientX,
      startY: e.clientY,
      dragging,
    };
    if (!dragging) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    moveTo(thumb, e.clientX);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    e.stopPropagation();
    const drag = dragRef.current;
    if (drag?.pointerId !== e.pointerId) return;
    if (!drag.dragging) {
      const dx = Math.abs(e.clientX - drag.startX);
      const dy = Math.abs(e.clientY - drag.startY);
      if (Math.max(dx, dy) < DRAG_START_PX) return;
      if (dy >= dx) {
        dragRef.current = null;
        return;
      }
      drag.dragging = true;
    }
    moveTo(drag.thumb, e.clientX);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    const drag = dragRef.current;
    if (drag?.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (!drag.dragging) moveTo(drag.thumb, e.clientX);
  };

  const onPointerCancel = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

  const fillLeft = ((valueMin - min) / (max - min)) * 100;
  const fillWidth = ((valueMax - valueMin) / (max - min)) * 100;

  return (
    <div className={`mx-auto w-full max-w-[99%] ${className}`.trim()}>
      <div className="relative w-full pt-7">
        <span className={styles.label} style={{ left: `${thumbLeftPercent(valueMin)}%` }}>
          {formatLabel(valueMin)}
        </span>
        <span className={styles.label} style={{ left: `${thumbLeftPercent(valueMax)}%` }}>
          {formatLabel(valueMax)}
        </span>
        <div ref={trackRef} className="relative h-6 w-full" role="group" aria-label={ariaLabel}>
          <div
            className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-gray-50"
            aria-hidden
          />
          <div
            className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary"
            style={{ left: `${fillLeft}%`, width: `${fillWidth}%` }}
            aria-hidden
          />
          <input
            type="range"
            min={min}
            max={max}
            value={valueMin}
            onChange={(e) => {
              const v = Number(e.target.value);
              onMinChange(v);
              if (v > valueMax) onMaxChange(v);
            }}
            className="dual-thumb-range-slider-thumb absolute left-0 top-0 z-[1] h-6 w-full cursor-pointer appearance-none bg-transparent pointer-events-none"
            aria-label={ariaLabelMin}
            tabIndex={-1}
          />
          <input
            type="range"
            min={min}
            max={max}
            value={valueMax}
            onChange={(e) => {
              const v = Number(e.target.value);
              onMaxChange(v);
              if (v < valueMin) onMinChange(v);
            }}
            className="dual-thumb-range-slider-thumb absolute left-0 top-0 z-[2] h-6 w-full cursor-pointer appearance-none bg-transparent pointer-events-none"
            aria-label={ariaLabelMax}
            tabIndex={-1}
          />
          {/* data-no-sheet-drag: 옆으로 끄는 손가락이 조금 내려가도 아래 창이 끌려 닫히지 않게 */}
          <div
            className="absolute inset-0 z-[3] cursor-pointer touch-pan-y"
            aria-hidden
            data-no-sheet-drag
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          />
        </div>
      </div>
      <div className={styles.hint}>
        <span>{formatLabel(min)}</span>
        <span>{formatLabel(max)}</span>
      </div>
      <style dangerouslySetInnerHTML={{ __html: THUMB_CSS }} />
    </div>
  );
}
