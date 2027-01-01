"use client";

import { ProductDetailSubTitle } from "../common/ProductDetailSubTitle";
import { sizeNote, sizeOptionLabel, sizeShortLabel } from "../../utils/cake-size.util";
import { choicePriceForSize, choicePriceLabel } from "../../utils/custom-option.util";
import {
  CakeSizeOption,
  CustomOption,
  CustomOptionChoice,
  CustomOptionType,
  VisibleStatus,
} from "../../types/product.type";

interface ProductDetailSizeOptionSectionProps {
  cakeSizeOptions: CakeSizeOption[];
  /** 추가 옵션. 고르는 옵션(맛·초 등)만 선택지와 가격을 보여 준다 */
  customOptions?: CustomOption[];
}

const SIZE_PIXELS = [40, 60, 84, 96];

function getSizePixel(index: number): number {
  if (index < SIZE_PIXELS.length) {
    return SIZE_PIXELS[index];
  }
  return SIZE_PIXELS[SIZE_PIXELS.length - 1]; // 96px
}

/** 표 한 줄: 왼쪽 이름과 작은 글, 오른쪽 추가금. details는 그 아래 한 줄을 다 쓴다 */
function PriceRow({
  name,
  note,
  price,
  details,
}: {
  name: string;
  note?: string;
  price: string;
  details?: string[];
}) {
  return (
    <div className="text-[13px]">
      <div className="flex justify-between gap-[12px]">
        <span className="flex min-w-0 flex-wrap gap-x-[6px] break-keep">
          <span className="text-gray-900">{name}</span>
          {note && <span className="text-gray-500">{note}</span>}
        </span>
        <span className="shrink-0 text-right text-gray-900">{price}</span>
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

/** 상품 상세의 '사이즈·옵션' 탭: 사이즈 그림·가격과 고르는 추가 옵션(맛 등)의 선택지·가격 */
export function ProductDetailSizeOptionSection({
  cakeSizeOptions,
  customOptions = [],
}: ProductDetailSizeOptionSectionProps) {
  const visibleSizeOptions = cakeSizeOptions.filter(
    (option) => option.visible === VisibleStatus.ENABLE,
  );

  const selectOptions = customOptions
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

  const maxSize = getSizePixel(visibleSizeOptions.length - 1);

  /** 사이즈마다 추가금이 다르면 "1호 5,000원", "2호 7,000원" */
  const sizePriceDetails = (choice: CustomOptionChoice) =>
    choice.sizePrices && visibleSizeOptions.length > 1
      ? visibleSizeOptions.map(
          (size) =>
            `${sizeShortLabel(size)} ${choicePriceForSize(choice, size.id).toLocaleString()}원`,
        )
      : undefined;

  return (
    <div>
      {/* 사이즈 옵션 */}
      {visibleSizeOptions.length > 0 && (
        <div className="mt-[4px] mb-[36px]">
          <ProductDetailSubTitle>사이즈</ProductDetailSubTitle>
          <div className="mb-[24px] px-[18px] overflow-x-auto">
            {/* 내용이 넘치지 않으면 mx-auto로 중앙, 넘치면 왼쪽부터 스크롤(잘림 없음) */}
            <div className="flex items-end gap-[6px] w-max mx-auto">
              {visibleSizeOptions.map((option, index) => {
                const size = getSizePixel(index);
                return (
                  <div key={index} className="flex flex-col items-center text-center gap-[9px]">
                    <div className="flex items-center justify-center" style={{ height: maxSize }}>
                      {option.topDisplayName ? (
                        // 2단은 위에서 본 모양: 큰 원 안에 작은 원. 지름은 두 개라 적지 않는다
                        <div
                          className="flex items-center justify-center rounded-full border border-gray-300"
                          style={{ width: size, height: size }}
                        >
                          <div className="h-[58%] w-[58%] rounded-full border border-gray-300" />
                        </div>
                      ) : (
                        <div
                          className="relative overflow-hidden rounded-full border border-gray-300 before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-0 before:w-full before:border-b before:border-dashed before:border-gray-300"
                          style={{ width: size, height: size }}
                        />
                      )}
                    </div>
                    <span className="text-sm text-gray-700">
                      {option.topDisplayName ? "2단" : option.displayName} <br />{" "}
                      {option.topDisplayName
                        ? `${option.displayName}+${option.topDisplayName}`
                        : `${option.lengthCm}cm`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex flex-col gap-[4px] py-[16px] px-[20px] bg-gray-50 rounded-lg">
            {visibleSizeOptions.map((option) => (
              <PriceRow
                key={option.id}
                name={sizeOptionLabel(option)}
                note={sizeNote(option)}
                price={`+${option.price.toLocaleString()}원`}
              />
            ))}
          </div>
        </div>
      )}
      {/* 고르는 추가 옵션 (맛·초 등) */}
      {selectOptions.map((option) => (
        <div key={option.id} className="mb-[24px]">
          <ProductDetailSubTitle>{option.name}</ProductDetailSubTitle>
          <div className="flex flex-col gap-[4px] py-[16px] px-[20px] bg-gray-50 rounded-lg">
            {option.choices.map((choice) => (
              <PriceRow
                key={choice.id}
                name={choice.label}
                details={sizePriceDetails(choice)}
                price={choicePriceLabel(choice, null, visibleSizeOptions) ?? "+0원"}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
