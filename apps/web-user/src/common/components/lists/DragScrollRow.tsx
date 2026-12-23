"use client";

import { useState, type HTMLAttributes, type RefObject } from "react";
import { useDragScroll } from "@/apps/web-user/common/hooks/useDragScroll";
import { cn } from "@/apps/web-user/common/lib/utils";

interface DragScrollRowProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "onMouseDown" | "onMouseMove" | "onMouseUp" | "onMouseLeave" | "onClickCapture" | "onDragStart"
> {
  /** 줄의 스크롤 자리를 밖에서 읽어야 할 때(점 표시 등) */
  rowRef?: RefObject<HTMLDivElement | null>;
}

/** 이 자리에서 누르면 옆으로 넘기는 줄을 끄는 것인지(넘치는 줄 안). 바깥 창도 끌리는 화면(지도 목록)이 자기 끌기를 쉬게 */
export function isOnDragRow(target: EventTarget | null): boolean {
  const row = target instanceof Element ? target.closest("[data-drag-row]") : null;
  return !!row && row.scrollWidth > row.clientWidth + 1;
}

/**
 * 가로로 넘기는 줄. 휴대폰은 손가락으로, PC는 마우스로 끌어 넘긴다.
 * 줄의 스크롤바를 숨겨 두어서 마우스만 있는 PC에서는 끌기가 넘기는 유일한 길이다
 * (12-23 검토: 바깥 손님 열에 넷이 PC인데 홈 "이런 디자인은 어떠세요?"·"비슷한 디자인"을 끝까지 볼 수 없었다).
 * 넘치는 줄에서만 손 모양 커서를 보인다. 새로 만드는 가로 줄은 overflow-x-auto 대신 이것을 쓴다
 */
export function DragScrollRow({
  rowRef,
  className,
  children,
  onMouseEnter,
  ...rest
}: DragScrollRowProps) {
  const { ref, isDragging, dragProps } = useDragScroll(rowRef);
  const [overflows, setOverflows] = useState(false);
  return (
    <div
      {...rest}
      ref={ref}
      data-drag-row
      {...dragProps}
      onMouseEnter={(e) => {
        setOverflows(e.currentTarget.scrollWidth > e.currentTarget.clientWidth + 1);
        onMouseEnter?.(e);
      }}
      className={cn(
        "scrollbar-hide flex select-none overflow-x-auto",
        overflows && (isDragging ? "cursor-grabbing" : "cursor-grab"),
        className,
      )}
    >
      {children}
    </div>
  );
}
