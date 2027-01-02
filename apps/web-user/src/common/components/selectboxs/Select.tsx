"use client";

import React, { useState, useRef, useEffect } from "react";
import { Icon } from "@/apps/web-user/common/components/icons";

/**
 * Select 옵션 타입
 */
export interface SelectOption<T = string> {
  value: T;
  label: string;
  /** 이름 뒤에 회색으로 붙는 짧은 설명. 자리가 모자라면 다음 줄로 내려간다 */
  note?: string;
  subLabel?: string;
}

/** 옵션 한 줄: 왼쪽 이름·설명, 오른쪽 금액. 좁은 화면에서는 이름 쪽만 줄을 바꾼다 */
function OptionText({ label, note, subLabel }: Omit<SelectOption<unknown>, "value">) {
  return (
    <span className="flex w-full items-center justify-between gap-[12px]">
      <span className="flex min-w-0 flex-wrap gap-x-[6px] break-keep">
        <span>{label}</span>
        {note && <span className="text-gray-500">{note}</span>}
      </span>
      {subLabel && <span className="shrink-0 text-gray-900">{subLabel}</span>}
    </span>
  );
}

/**
 * 커스텀 Select 컴포넌트 (div/ul/li 기반)
 *
 * @example
 * <Select
 *   value={selectedSize}
 *   onChange={setSelectedSize}
 *   label="사이즈 선택"
 *   options={[
 *     { value: "", label: "사이즈를 선택해주세요" },
 *     { value: "도시락", label: "도시락" },
 *     { value: "미니", label: "미니 (1~2인)" },
 *     { value: "1호", label: "1호 (2~3인)" },
 *     { value: "2호", label: "2호 (4~5인)" },
 *     { value: "3호", label: "3호 (6~8인)" },
 *   ]}
 * />
 */
interface SelectProps<T = string> {
  /** 선택된 값 */
  value: T;
  /** 값 변경 핸들러 */
  onChange: (value: T) => void;
  /** 옵션 목록 */
  options: SelectOption<T>[];
  /** 라벨 텍스트 */
  label?: string;
  /** 에러 메시지 */
  error?: string;
  /** 비활성화 여부 */
  disabled?: boolean;
  /** 추가 클래스명 */
  className?: string;
  /** 외부에서 드롭다운을 열기 위한 신호 */
  openSignal?: number;
  /** 라벨 옆에 회색 "(선택)" 표시 (선택 입력 항목) */
  optional?: boolean;
}

export const Select = <T extends string | number = string>({
  value,
  onChange,
  options,
  label,
  error,
  disabled = false,
  className = "",
  openSignal,
  optional = false,
}: SelectProps<T>) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const lastOpenSignalRef = useRef(openSignal);

  // 지금 고른 옵션
  const selectedOption = options.find((opt) => opt.value === value);

  // 외부 클릭 시 드롭다운 닫기
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (openSignal === undefined) return;
    if (lastOpenSignalRef.current === openSignal) return;
    lastOpenSignalRef.current = openSignal;
    if (!disabled) {
      setIsOpen(true);
      // 초점이 옮겨지며 생기는 스크롤이 아래의 부드러운 스크롤을 끊지 않게 한다
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, [openSignal, disabled]);

  // 화면(창) 아래쪽 칸을 열면 목록이 가려진 곳에 펼쳐진다 — 목록 끝까지 보일 만큼만 올린다
  useEffect(() => {
    if (!isOpen) return;
    containerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [isOpen]);

  const handleToggle = () => {
    if (!disabled) {
      setIsOpen(!isOpen);
    }
  };

  const handleSelect = (option: SelectOption<T>) => {
    onChange(option.value);
    setIsOpen(false);
  };

  return (
    <div className="w-full scroll-my-[16px]" ref={containerRef}>
      {label && (
        <label className="block mb-[10px] text-sm font-bold text-gray-900">
          {label} {optional && <span className="font-normal text-gray-300">(선택)</span>}
        </label>
      )}
      <div className="relative">
        {/* 트리거 버튼 */}
        <button
          type="button"
          onClick={handleToggle}
          disabled={disabled}
          aria-label={label || "Select"}
          ref={triggerRef}
          className={`
            w-full min-h-[42px] py-[10px] pl-[12px] pr-[36px] text-left text-sm
            border border-gray-100 transition-colors outline-none
            ${isOpen ? "rounded-t-lg border-b-0" : "rounded-lg"}
            ${isOpen && !value ? "bg-gray-50 text-gray-500" : value ? "bg-white text-gray-900" : "bg-white text-gray-500"}
            ${className}
          `
            .trim()
            .replace(/\s+/g, " ")}
        >
          <OptionText
            label={selectedOption?.label || ""}
            note={selectedOption?.note}
            subLabel={selectedOption?.subLabel}
          />
        </button>
        <Icon
          name="selectArrow"
          width={20}
          height={20}
          className={`
            absolute right-[12px] top-[11px] text-gray-400 pointer-events-none
            transition-transform duration-base motion-reduce:transition-none
            ${isOpen ? "rotate-0" : "rotate-180"}
          `
            .trim()
            .replace(/\s+/g, " ")}
        />

        {/* 드롭다운 메뉴 */}
        {isOpen && (
          <ul className="w-full bg-white border border-gray-100 border-t-0 rounded-b-lg max-h-[236px] overflow-y-auto">
            {options
              .filter((option) => option.value !== "")
              .map((option) => (
                <li
                  key={String(option.value)}
                  onClick={() => handleSelect(option)}
                  className="flex min-h-[42px] items-center px-[12px] py-[11px] text-sm cursor-pointer transition-colors text-gray-900"
                >
                  <OptionText label={option.label} note={option.note} subLabel={option.subLabel} />
                </li>
              ))}
          </ul>
        )}
      </div>
      {error && <p className="mt-[6px] text-xs text-red-400">{error}</p>}
    </div>
  );
};
