"use client";

import { ProductDetailSubTitle } from "../common/ProductDetailSubTitle";
import { DragScrollRow } from "@/apps/web-user/common/components/lists/DragScrollRow";
import {
  sizeCirclePx,
  sizeLengthLabel,
  sizeNote,
  sizeOptionLabel,
  sizePriceLabel,
  sizeShortLabel,
} from "../../utils/cake-size.util";
import { choicePriceForSize, choicePriceLabel } from "../../utils/custom-option.util";
import {
  CakeSizeOption,
  CustomOption,
  CustomOptionChoice,
  CustomOptionType,
  VisibleStatus,
} from "../../types/product.type";

interface ProductDetailSizeOptionSectionProps {
  /** 판매가. 사이즈마다 더한 값을 보인다 */
  salePrice: number;
  /** 견적 받기 상품이면 상품 가격처럼 값 뒤에 "~" */
  isQuote?: boolean;
  cakeSizeOptions: CakeSizeOption[] | null;
  /** 추가 옵션. 고르는 옵션(맛·초 등)만 선택지와 가격을 보여 준다 */
  customOptions?: CustomOption[];
}

/** 이 탭에 보이는 옵션: 고르는 옵션(맛·초 등)만. 글·사진을 받는 옵션은 예약 창에서만 묻는다 */
function visibleSelectOptions(customOptions: CustomOption[]) {
  return customOptions
    .filter(
      (option) =>
        option.visible === VisibleStatus.ENABLE &&
        (option.type === CustomOptionType.SINGLE_SELECT ||
          option.type === CustomOptionType.MULTI_SELECT),
    )
    .map((option) => ({
      ...option,
      choices: (option.choices ?? []).filter((choice) => choice.visible === VisibleStatus.ENABLE),
    }))
    .filter((option) => option.choices.length > 0);
}

/** 서버는 사이즈를 한 번도 적지 않은 상품에 null을 준다 */
const visibleSizes = (sizes: CakeSizeOption[] | null) =>
  (sizes ?? []).filter((size) => size.visible === VisibleStatus.ENABLE);

/** 보일 사이즈·옵션이 하나라도 있는지(없으면 탭을 그리지 않는다) */
export function hasSizeOrOptionInfo(
  cakeSizeOptions: CakeSizeOption[] | null,
  customOptions: CustomOption[] = [],
): boolean {
  return visibleSizes(cakeSizeOptions).length > 0 || visibleSelectOptions(customOptions).length > 0;
}

/** 표 한 줄: 왼쪽 이름과 작은 글, 오른쪽 금액(추가금이 없는 옵션은 비움). details는 그 아래 한 줄을 다 쓴다 */
function PriceRow({
  name,
  note,
  price,
  details,
}: {
  name: string;
  note?: string;
  price?: string;
  details?: string[];
}) {
  return (
    <div className="text-[13px]">
      <div className="flex justify-between gap-[12px]">
        <span className="flex min-w-0 flex-wrap gap-x-[6px] break-keep">
          <span className="text-gray-900">{name}</span>
          {note && <span className="text-gray-500">{note}</span>}
        </span>
        {price && <span className="shrink-0 text-right text-gray-900">{price}</span>}
      </div>
      {details && (
        <p className="flex flex-wrap gap-x-[10px] text-gray-500">
          {details.map((detail) => (
            <span key={detail} className="whitespace-nowrap">
              {detail}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/**
 * 상품 상세의 '사이즈·옵션' 탭: 사이즈 그림과 그 사이즈로 사는 값, 고르는 추가 옵션(맛 등)의 선택지와 더하는 값.
 * 사이즈는 더한 값(90,000원), 옵션은 더하는 돈(+1,000원) — 추가금이 없는 옵션에는 값을 쓰지 않는다
 */
export function ProductDetailSizeOptionSection({
  salePrice,
  isQuote = false,
  cakeSizeOptions,
  customOptions = [],
}: ProductDetailSizeOptionSectionProps) {
  const visibleSizeOptions = visibleSizes(cakeSizeOptions);
  const selectOptions = visibleSelectOptions(customOptions);
  const circles = visibleSizeOptions.map(sizeCirclePx);
  const rowHeight = Math.max(0, ...circles.map((circle) => circle.outer));

  /** 사이즈마다 추가금이 다르면 "1호 5,000원", "2호 7,000원" */
  const sizePriceDetails = (choice: CustomOptionChoice) =>
    choice.sizePrices && visibleSizeOptions.length > 1
      ? visibleSizeOptions.map(
          (size) =>
            `${sizeShortLabel(size)} ${choicePriceForSize(choice, size.id).toLocaleString()}원`,
        )
      : undefined;

  return (
    <div className="flex flex-col gap-[24px]">
      {/* 사이즈 옵션 */}
      {visibleSizeOptions.length > 0 && (
        <div>
          <ProductDetailSubTitle>사이즈</ProductDetailSubTitle>
          {/* 제목과 같은 왼쪽에서 시작한다. 가운데로 모으면 사이즈가 하나·둘일 때 앞이 비어 보였다(운영자 2027-01-02) */}
          <DragScrollRow className="-mx-[20px] mb-[24px] gap-[12px] px-[20px]">
            {visibleSizeOptions.map((option, index) => {
              const { outer, inner } = circles[index];
              return (
                <div
                  key={option.id}
                  className="flex shrink-0 flex-col items-center gap-[9px] text-center"
                >
                  <div className="flex items-center justify-center" style={{ height: rowHeight }}>
                    {inner ? (
                      // 2단은 위에서 본 모양: 큰 원 안에 작은 원. 지름은 두 개라 적지 않는다
                      <div
                        className="flex items-center justify-center rounded-full border border-gray-300"
                        style={{ width: outer, height: outer }}
                      >
                        <div
                          className="rounded-full border border-gray-300"
                          style={{ width: inner, height: inner }}
                        />
                      </div>
                    ) : (
                      <div
                        className="relative overflow-hidden rounded-full border border-gray-300 before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-0 before:w-full before:border-b before:border-dashed before:border-gray-300"
                        style={{ width: outer, height: outer }}
                      />
                    )}
                  </div>
                  <span className="whitespace-nowrap text-sm text-gray-700">
                    {option.topDisplayName ? "2단" : option.displayName} <br />{" "}
                    {option.topDisplayName
                      ? `${option.displayName}+${option.topDisplayName}`
                      : sizeLengthLabel(option)}
                  </span>
                </div>
              );
            })}
          </DragScrollRow>
          <div className="flex flex-col gap-[4px] py-[16px] px-[20px] bg-gray-50 rounded-lg">
            {visibleSizeOptions.map((option) => (
              <PriceRow
                key={option.id}
                name={sizeOptionLabel(option)}
                note={sizeNote(option)}
                price={`${sizePriceLabel(salePrice, option)}${isQuote ? "~" : ""}`}
              />
            ))}
          </div>
        </div>
      )}
      {/* 고르는 추가 옵션 (맛·초 등) */}
      {selectOptions.map((option) => (
        <div key={option.id}>
          <ProductDetailSubTitle>{option.name}</ProductDetailSubTitle>
          <div className="flex flex-col gap-[4px] py-[16px] px-[20px] bg-gray-50 rounded-lg">
            {option.choices.map((choice) => (
              <PriceRow
                key={choice.id}
                name={choice.label}
                details={sizePriceDetails(choice)}
                price={choicePriceLabel(choice, null, visibleSizeOptions)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
