/**
 * 사이즈 하나의 칸: 사이즈(도시락~3호·2단) / 지름, 2단이면 아래·위 / 추가금 / 몇 명이 먹는지 / 설명.
 * 상품 폼의 사이즈 줄과 네이버 상품 한꺼번에 가져오기의 "똑같이 넣을 것"이 같이 쓴다.
 */
import type { ReactNode } from "react";
import { AffixNumberInput } from "@/apps/web-seller/common/components/inputs/AffixNumberInput";
import { TextInput } from "@/apps/web-seller/common/ui/Field";
import { SheetSelect } from "@/apps/web-seller/common/ui/OptionSheet";
import type {
  CakeSizeDisplayName,
  CakeSizeOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import {
  CAKE_SIZE_CHOICES,
  TIER_CAKE_SIZES,
  TWO_TIER,
  pickCakeSize,
  setTier,
  tierTopSizes,
} from "@/apps/web-seller/features/product/utils/cake-size.util";

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
/** 한 줄: 칸을 같은 너비로 나눈다 */
const ROW = "grid auto-cols-fr grid-flow-col gap-2";

export function CakeSizeFields({
  size,
  onChange,
  withPrice = false,
  lengthInvalid = false,
  disabled,
  action,
}: {
  size: CakeSizeOptionDto;
  onChange: (next: CakeSizeOptionDto) => void;
  /** 추가금 칸을 보일지(한꺼번에 가져오기는 상품마다 가격이 있어 안 보인다) */
  withPrice?: boolean;
  lengthInvalid?: boolean;
  disabled?: boolean;
  /** 사이즈 고르기 오른쪽(삭제 버튼) */
  action?: ReactNode;
}) {
  const top = size.topDisplayName;
  const patch = (next: Partial<CakeSizeOptionDto>) => onChange({ ...size, ...next });

  return (
    <div className="flex flex-col gap-2 font-app">
      <div className="flex items-center gap-2">
        <SheetSelect
          label="사이즈"
          value={top ? TWO_TIER : size.displayName}
          options={toOptions(CAKE_SIZE_CHOICES)}
          disabled={disabled}
          className="min-w-0 flex-1"
          onChange={(choice) => onChange(pickCakeSize(size, choice))}
        />
        {action}
      </div>
      {top ? (
        <div className={ROW}>
          <SheetSelect
            label="아래 케이크"
            prefix="아래"
            value={size.displayName}
            options={toOptions(TIER_CAKE_SIZES)}
            disabled={disabled}
            onChange={(bottom) => onChange(setTier(size, bottom as CakeSizeDisplayName, top))}
          />
          <SheetSelect
            label="위 케이크"
            prefix="위"
            value={top}
            options={toOptions(tierTopSizes(size.displayName))}
            disabled={disabled}
            onChange={(next) =>
              onChange(setTier(size, size.displayName, next as CakeSizeDisplayName))
            }
          />
        </div>
      ) : null}
      {!top || withPrice ? (
        // 360보다 좁으면 "20,000원"의 끝이 잘려 한 줄에 하나씩
        <div className={`${ROW} max-[359px]:grid-flow-row`}>
          {top ? null : (
            <AffixNumberInput
              prefix="지름"
              suffix="cm"
              aria-label="지름(cm)"
              value={size.lengthCm || undefined}
              onChange={(lengthCm) => patch({ lengthCm: lengthCm ?? 0 })}
              placeholder="0"
              disabled={disabled}
              integer={false}
              invalid={lengthInvalid}
            />
          )}
          {withPrice ? (
            <AffixNumberInput
              prefix="추가금"
              suffix="원"
              aria-label="추가금(원)"
              value={size.price}
              onChange={(price) => patch({ price: price ?? 0 })}
              placeholder="0"
              min={0}
              disabled={disabled}
            />
          ) : null}
        </div>
      ) : null}
      <div className={ROW}>
        <AffixNumberInput
          prefix="인원"
          suffix="명"
          aria-label="몇 명이 먹는지(적은 쪽)"
          value={size.minPeople ?? undefined}
          onChange={(value) => patch({ minPeople: value || null })}
          placeholder="예: 2"
          maxLength={3}
          disabled={disabled}
        />
        <AffixNumberInput
          prefix="~"
          suffix="명"
          aria-label="몇 명이 먹는지(많은 쪽)"
          value={size.maxPeople ?? undefined}
          onChange={(value) => patch({ maxPeople: value || null })}
          placeholder="예: 4"
          maxLength={3}
          disabled={disabled}
        />
      </div>
      <TextInput
        aria-label="사이즈 설명"
        value={size.description ?? ""}
        onChange={(e) => patch({ description: e.target.value })}
        placeholder="설명 (선택, 예: 디자인 포함)"
        disabled={disabled}
      />
    </div>
  );
}
