"use client";

import { RefObject, useEffect, useRef, useState } from "react";
import { DatePickerInput } from "@/apps/web-user/common/components/datepickers/DatePicker";
import { Select } from "@/apps/web-user/common/components/selectboxs/Select";
import { TextArea } from "@/apps/web-user/common/components/textareas/TextArea";
import {
  CakeSizeOption,
  CustomOption,
  CustomOptionType,
} from "@/apps/web-user/features/product/types/product.type";
import {
  hasSelectionValue,
  type OptionSelection,
  type OptionSelections,
} from "@/apps/web-user/features/product/utils/custom-option.util";
import { sizeNote, sizeOptionLabel } from "@/apps/web-user/features/product/utils/cake-size.util";
import { CustomOptionField } from "./CustomOptionField";
import type { OptionsFieldKey } from "./types";

interface ReservationOptionsViewProps {
  selectedDate: Date | null;
  /** 노출 중인 사이즈·추가 옵션(맛 등) */
  sizeOptions: CakeSizeOption[];
  customOptions: CustomOption[];
  selectedSizeId: string;
  setSelectedSizeId: (value: string) => void;
  selections: OptionSelections;
  onOptionChange: (optionId: string, selection: OptionSelection) => void;
  requestMessage: string;
  setRequestMessage: (value: string) => void;
  handleOpenCalendar: () => void;
  dateSelectionSignal: number;
  isAddingFromConfirm?: boolean;
  isEditingFromConfirm?: boolean;
  /** '선택완료'를 눌렀는데 비어 있는 필수 항목이 있을 때 오류 표시 */
  showValidationErrors?: boolean;
  firstInvalidField?: OptionsFieldKey | null;
  /** 값이 바뀔 때마다 firstInvalidField 위치로 스크롤 */
  invalidFieldSignal?: number;
  /** 픽업날짜 입력 영역을 숨김 (옵션 변경 시트 등 날짜 편집이 불필요한 경우) */
  hideDatePicker?: boolean;
}

const REQUIRED_OPTION_ERROR = "필수 옵션이에요.";

export function ReservationOptionsView({
  selectedDate,
  sizeOptions,
  customOptions,
  selectedSizeId,
  setSelectedSizeId,
  selections,
  onOptionChange,
  requestMessage,
  setRequestMessage,
  handleOpenCalendar,
  dateSelectionSignal,
  isAddingFromConfirm,
  isEditingFromConfirm,
  showValidationErrors = false,
  firstInvalidField = null,
  invalidFieldSignal = 0,
  hideDatePicker = false,
}: ReservationOptionsViewProps) {
  const dateRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [sizeOpenSignal, setSizeOpenSignal] = useState(0);
  const isFirstSizePickRef = useRef(false);

  const scrollToRef = (ref: RefObject<HTMLDivElement | null>) => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const scrollToOption = (option: CustomOption | undefined) => {
    if (!option) return;
    const element = optionRefs.current[option.id];
    element?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (option.type === CustomOptionType.TEXT) {
      element?.querySelector("textarea")?.focus();
    }
  };

  // 날짜 선택 → 사이즈 → 첫 추가 옵션(맛 등) 순서로 다음 입력으로 안내.
  // 사이즈가 없는 상품(사이즈 칸을 그리지 않음)은 바로 첫 추가 옵션으로
  useEffect(() => {
    if (dateSelectionSignal === 0) return;
    if (sizeOptions.length === 0) {
      scrollToOption(customOptions.find((option) => !selections[option.id]));
      return;
    }
    if (!selectedSizeId) {
      scrollToRef(sizeRef);
      setSizeOpenSignal((prev) => prev + 1);
    }
    // 날짜를 고른 신호에만 반응
  }, [dateSelectionSignal, selectedSizeId]);

  const handleSizeChange = (sizeId: string) => {
    isFirstSizePickRef.current = !selectedSizeId;
    setSelectedSizeId(sizeId);
  };

  useEffect(() => {
    // 손님이 사이즈를 처음 고른 순간에만. 예약한 옵션을 바꾸는 창과 AI가 채운 주소는 고른 사이즈가 조금 뒤에 채워질
    // 뿐이라 옮기지 않는다(글 칸으로 가면 키보드가 뜨고, 비어 있는 날짜를 지나친다)
    if (!isFirstSizePickRef.current) return;
    isFirstSizePickRef.current = false;
    scrollToOption(customOptions.find((option) => !selections[option.id]));
  }, [selectedSizeId]);

  // '선택완료'에서 막혔을 때 처음 비어 있는 항목으로 이동
  useEffect(() => {
    if (!invalidFieldSignal || !firstInvalidField) return;
    if (firstInvalidField === "date") scrollToRef(dateRef);
    else if (firstInvalidField === "size") scrollToRef(sizeRef);
    else {
      const optionId = firstInvalidField.slice("option:".length);
      scrollToOption(customOptions.find((option) => option.id === optionId));
    }
    // 신호가 바뀔 때만 이동
  }, [invalidFieldSignal]);

  // '선택완료'를 누른 뒤에는 비어 있는 필수 항목을 모두 표시하고, 채우면 바로 사라진다
  const errorIf = (isEmpty: boolean, message: string) =>
    showValidationErrors && isEmpty ? message : undefined;
  const dateError = errorIf(!selectedDate, "픽업 날짜를 선택해주세요.");
  const optionError = (option: CustomOption) =>
    showValidationErrors && option.required && !hasSelectionValue(option, selections[option.id])
      ? REQUIRED_OPTION_ERROR
      : undefined;

  return (
    <div className="px-[20px] py-[24px] flex flex-col gap-[24px]">
      {!hideDatePicker && (
        <div ref={dateRef}>
          <DatePickerInput
            value={selectedDate}
            label="픽업날짜 선택"
            placeholder="픽업할 날짜와 시간을 선택해주세요"
            onOpen={handleOpenCalendar}
            hint={
              isAddingFromConfirm || isEditingFromConfirm
                ? "*바꾸면 함께 예약하는 모든 상품의 픽업 날짜도 같이 바뀌어요."
                : undefined
            }
          />
          {dateError && <p className="mt-[6px] text-xs text-red-400">{dateError}</p>}
        </div>
      )}
      {/* 사이즈가 없는 상품은 칸을 그리지 않는다(서버도 사이즈 없이 받고, 상품 상세 '사이즈·옵션' 탭도 숨김) */}
      {sizeOptions.length > 0 && (
        <div ref={sizeRef}>
          <Select
            label="사이즈 선택"
            value={selectedSizeId}
            onChange={handleSizeChange}
            openSignal={sizeOpenSignal}
            error={errorIf(
              sizeOptions.length > 0 && !sizeOptions.some((size) => size.id === selectedSizeId),
              "사이즈를 선택해주세요.",
            )}
            options={[
              { value: "", label: "사이즈를 선택해주세요" },
              ...sizeOptions.map((size) => ({
                value: size.id,
                label: sizeOptionLabel(size),
                note: sizeNote(size),
                subLabel: size.price > 0 ? `+${size.price.toLocaleString()}원` : undefined,
              })),
            ]}
          />
        </div>
      )}
      {customOptions.map((option) => (
        <div
          key={option.id}
          ref={(element) => {
            optionRefs.current[option.id] = element;
          }}
        >
          <CustomOptionField
            option={option}
            sizes={sizeOptions}
            selectedSizeId={selectedSizeId}
            selection={selections[option.id]}
            onChange={(selection) => onOptionChange(option.id, selection)}
            error={optionError(option)}
          />
        </div>
      ))}
      <TextArea
        label={
          <>
            요청사항 <span className="font-normal text-gray-300">(선택)</span>
          </>
        }
        value={requestMessage}
        onChange={setRequestMessage}
        placeholder="요청사항을 입력해주세요."
        maxLength={200}
        showCount
      />
    </div>
  );
}
