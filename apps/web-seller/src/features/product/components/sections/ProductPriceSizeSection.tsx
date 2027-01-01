import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { BaseButton as Button } from "@/apps/web-seller/common/components/buttons/BaseButton";
import { BaseInput as Input } from "@/apps/web-seller/common/components/inputs/BaseInput";
import { SheetSelect } from "@/apps/web-seller/common/ui/OptionSheet";
import { Switch } from "@/apps/web-seller/common/ui/Toggle";
import { useInMobileFrame } from "@/apps/web-seller/common/components/layouts/mobile-frame.context";
import { NumberInput } from "@/apps/web-seller/common/components/inputs/NumberInput";
import { AffixNumberInput } from "@/apps/web-seller/common/components/inputs/AffixNumberInput";
import { Checkbox } from "@/apps/web-seller/common/components/inputs/Checkbox";
import {
  CakeSizeDisplayName,
  EnableStatus,
  type CakeSizeOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import type { ProductForm } from "@/apps/web-seller/features/product/types/product.ui";
import { FormSection } from "@/apps/web-seller/common/components/sections/FormSection";
import {
  newCakeSize,
  nextCakeSizeName,
  renameCakeSize,
} from "@/apps/web-seller/features/product/utils/cake-size.util";

type Errors = Partial<Record<keyof ProductForm, string>>;

interface Props {
  form: ProductForm;
  errors: Errors;
  onChange: (patch: Partial<ProductForm>) => void;
  disabled?: boolean;
}

const SIZE_NAMES = Object.values(CakeSizeDisplayName);
const won = (n: number) => `${n.toLocaleString()}원`;
const SIZE_OPTIONS = SIZE_NAMES.map((name) => ({ value: name, label: name }));
const SIZE_DESCRIPTION_EXAMPLE = "설명 (선택, 예: 2~3인용, 1호+3호 2단)";

const selectClass =
  "h-9 rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

/**
 * 가격과 사이즈. Picake는 "판매가 + 사이즈 추가금"이라, 사이즈마다 손님이 실제로 내는 금액을 옆에 보여 준다.
 * 정가는 할인할 때만 보인다(할인하지 않으면 정가 = 판매가).
 */
export function ProductPriceSizeSection({ form, errors, onChange, disabled }: Props) {
  // 견적 받기 상품(기획 I-01)은 손님이 이 값을 바로 내지 않는다 — 손님 화면에 "~"를 붙여 보이는 시작 가격
  const quote = form.orderMethod === "QUOTE";
  const priceLabel = quote ? "손님 화면" : "손님 결제";
  const priceSuffix = quote ? "~" : "";
  const inFrame = useInMobileFrame();
  // 정가가 판매가보다 크면(수정 화면·네이버 가져오기) 할인 중으로 본다. 끄는 것은 스위치로만 — 칸 값으로 그때그때 셈하면
  // 판매가를 지우고 다시 치는 순간 할인이 꺼져 정가까지 새 판매가로 바뀌었다(12-23 검토)
  const pricedAsDiscount =
    form.originalPrice != null && form.salePrice != null && form.originalPrice > form.salePrice;
  const [discount, setDiscount] = useState(pricedAsDiscount);
  // 이 칸에서 고친 값이면 스위치를 그대로 두고, 바깥에서 채운 값(네이버 다시 불러오기, 다른 기기에서 고친 값)이면 그 값으로 다시 정한다
  const lastOwn = useRef<{ originalPrice?: number; salePrice?: number } | null>(null);
  const changePrice = (prices: { originalPrice?: number; salePrice?: number }) => {
    lastOwn.current = { originalPrice: form.originalPrice, salePrice: form.salePrice, ...prices };
    onChange(prices);
  };
  useEffect(() => {
    const own = lastOwn.current;
    if (own && own.originalPrice === form.originalPrice && own.salePrice === form.salePrice) return;
    lastOwn.current = null;
    setDiscount(pricedAsDiscount);
  }, [form.originalPrice, form.salePrice, pricedAsDiscount]);
  const base = form.salePrice ?? 0;
  const sizes = form.cakeSizeOptions ?? [];

  const setSalePrice = (salePrice: number | undefined) =>
    changePrice(discount ? { salePrice } : { salePrice, originalPrice: salePrice });

  const toggleDiscount = (on: boolean) => {
    setDiscount(on);
    if (!on) changePrice({ originalPrice: form.salePrice });
  };

  const updateSize = (index: number, patch: Partial<CakeSizeOptionDto>) =>
    onChange({ cakeSizeOptions: sizes.map((s, i) => (i === index ? { ...s, ...patch } : s)) });

  /** 이름을 바꾸면 지름도 그 사이즈의 흔한 값으로(직접 적은 지름은 그대로) */
  const renameSize = (index: number, name: string) =>
    updateSize(index, renameCakeSize(sizes[index], name as CakeSizeDisplayName));

  const addSize = () =>
    onChange({ cakeSizeOptions: [...sizes, newCakeSize(nextCakeSizeName(sizes))] });

  const priceError = errors.salePrice || errors.originalPrice;

  return (
    <FormSection
      id="section-price"
      title="가격과 사이즈"
      description="가장 작은 사이즈 가격을 판매가로 적고, 큰 사이즈는 추가금으로 정해요."
      error={!!(priceError || errors.cakeSizeOptions)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">
            판매가 <span className="text-destructive">*</span>
          </label>
          {inFrame ? (
            <AffixNumberInput
              suffix="원"
              aria-label="판매가(원)"
              value={form.salePrice}
              onChange={setSalePrice}
              placeholder="예: 38,000"
              min={0}
              disabled={disabled}
              invalid={Boolean(errors.salePrice)}
            />
          ) : (
            <div className="flex items-center gap-2">
              <NumberInput
                value={form.salePrice}
                onChange={setSalePrice}
                placeholder="예: 38,000"
                min={0}
                disabled={disabled}
                className={errors.salePrice ? "border-destructive" : ""}
              />
              <span className="text-sm text-muted-foreground">원</span>
            </div>
          )}
        </div>
        {discount && (
          <div>
            <label className="mb-1 block text-sm font-medium">할인 전 가격(정가)</label>
            {inFrame ? (
              <AffixNumberInput
                suffix="원"
                aria-label="할인 전 가격(원)"
                value={form.originalPrice}
                onChange={(originalPrice) => changePrice({ originalPrice })}
                placeholder="예: 42,000"
                min={0}
                disabled={disabled}
                invalid={Boolean(errors.originalPrice)}
              />
            ) : (
              <div className="flex items-center gap-2">
                <NumberInput
                  value={form.originalPrice}
                  onChange={(originalPrice) => changePrice({ originalPrice })}
                  placeholder="예: 42,000"
                  min={0}
                  disabled={disabled}
                  className={errors.originalPrice ? "border-destructive" : ""}
                />
                <span className="text-sm text-muted-foreground">원</span>
              </div>
            )}
          </div>
        )}
      </div>
      {inFrame ? (
        // 휴대폰 틀 안: 켜고 끄는 설정은 스위치 줄(판매 상태와 같은 모양)
        <div className="mt-2 flex min-h-14 items-center gap-3 font-app">
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-body font-semibold text-ink-900">할인해서 팔기</span>
            <span className="text-caption text-ink-600">
              손님 화면에 할인 전 가격이 함께 보여요
            </span>
          </span>
          <Switch
            label="할인해서 팔기"
            checked={discount}
            disabled={disabled}
            onChange={toggleDiscount}
          />
        </div>
      ) : (
        <div className="mt-2">
          <Checkbox
            checked={discount}
            onChange={toggleDiscount}
            disabled={disabled}
            label={
              <span className="text-sm">
                할인해서 팔기 (손님 화면에 할인 전 가격이 함께 보여요)
              </span>
            }
          />
        </div>
      )}
      {priceError && <p className="mt-1 text-sm text-destructive">{priceError}</p>}

      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-medium">
            사이즈 <span className="text-destructive">*</span>
          </p>
          <Button type="button" size="sm" variant="outline" onClick={addSize} disabled={disabled}>
            <Plus className="h-4 w-4" />
            사이즈 추가
          </Button>
        </div>
        <ul className="divide-y rounded-lg border">
          {sizes.map((size, index) => {
            const hidden = size.visible !== EnableStatus.ENABLE;
            if (inFrame) {
              // 휴대폰 틀 안: 사이즈(앱 목록 창) + 삭제 / 지름·추가금 두 칸 / 설명 / 손님 결제 · 판매
              return (
                <li key={size.id ?? `new-${index}`} className="flex flex-col gap-2 p-4 font-app">
                  <div className="flex items-center gap-2">
                    <SheetSelect
                      label="사이즈"
                      value={size.displayName}
                      options={SIZE_OPTIONS}
                      disabled={disabled}
                      className="min-w-0 flex-1"
                      onChange={(v) => renameSize(index, v)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`${size.displayName} 사이즈 삭제`}
                      className="h-9 w-9 shrink-0"
                      disabled={disabled || sizes.length <= 1}
                      onClick={() =>
                        onChange({ cakeSizeOptions: sizes.filter((_, i) => i !== index) })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <AffixNumberInput
                      prefix="지름"
                      suffix="cm"
                      aria-label="지름(cm)"
                      value={size.lengthCm || undefined}
                      onChange={(v) => updateSize(index, { lengthCm: v ?? 0 })}
                      placeholder="0"
                      disabled={disabled}
                      integer={false}
                    />
                    <AffixNumberInput
                      prefix="추가금"
                      suffix="원"
                      aria-label="추가금(원)"
                      value={size.price}
                      onChange={(v) => updateSize(index, { price: v ?? 0 })}
                      placeholder="0"
                      min={0}
                      disabled={disabled}
                    />
                  </div>
                  <Input
                    aria-label="사이즈 설명"
                    value={size.description ?? ""}
                    onChange={(e) => updateSize(index, { description: e.target.value })}
                    placeholder={SIZE_DESCRIPTION_EXAMPLE}
                    disabled={disabled}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-caption text-ink-600">
                      {priceLabel}{" "}
                      <b className="text-sub font-bold text-ink-900">
                        {won(base + (size.price || 0))}
                        {priceSuffix}
                      </b>
                    </span>
                    <span className="flex items-center gap-2 text-sub text-ink-700">
                      {hidden ? "판매 안 함" : "판매"}
                      <Switch
                        label={`${size.displayName} 판매`}
                        checked={!hidden}
                        disabled={disabled}
                        onChange={(checked) =>
                          updateSize(index, {
                            visible: checked ? EnableStatus.ENABLE : EnableStatus.DISABLE,
                          })
                        }
                      />
                    </span>
                  </div>
                </li>
              );
            }
            return (
              <li key={size.id ?? `new-${index}`} className={`p-3 ${hidden ? "bg-muted/40" : ""}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="사이즈"
                    className={selectClass}
                    value={size.displayName}
                    disabled={disabled}
                    onChange={(e) => renameSize(index, e.target.value)}
                  >
                    {SIZE_NAMES.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <div className="flex w-24 items-center gap-1">
                    <NumberInput
                      aria-label="지름"
                      value={size.lengthCm || undefined}
                      onChange={(v) => updateSize(index, { lengthCm: v ?? 0 })}
                      placeholder="지름"
                      disabled={disabled}
                      integer={false}
                    />
                    <span className="text-xs text-muted-foreground">cm</span>
                  </div>
                  <div className="flex w-32 items-center gap-1">
                    <span className="text-xs text-muted-foreground">+</span>
                    <NumberInput
                      aria-label="추가금"
                      value={size.price}
                      onChange={(v) => updateSize(index, { price: v ?? 0 })}
                      placeholder="0"
                      min={0}
                      disabled={disabled}
                    />
                    <span className="text-xs text-muted-foreground">원</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    = {priceLabel}{" "}
                    <b className="text-foreground">
                      {won(base + (size.price || 0))}
                      {priceSuffix}
                    </b>
                  </span>
                  <div className="ml-auto flex items-center gap-2">
                    <Checkbox
                      checked={!hidden}
                      onChange={(checked) =>
                        updateSize(index, {
                          visible: checked ? EnableStatus.ENABLE : EnableStatus.DISABLE,
                        })
                      }
                      disabled={disabled}
                      label={<span className="text-xs">판매</span>}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`${size.displayName} 사이즈 삭제`}
                      className="h-auto w-auto rounded p-1 text-muted-foreground shadow-none hover:bg-transparent hover:text-destructive disabled:opacity-40"
                      disabled={disabled || sizes.length <= 1}
                      onClick={() =>
                        onChange({ cakeSizeOptions: sizes.filter((_, i) => i !== index) })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <Input
                  aria-label="사이즈 설명"
                  className="mt-2 h-8 text-sm"
                  value={size.description ?? ""}
                  onChange={(e) => updateSize(index, { description: e.target.value })}
                  placeholder={SIZE_DESCRIPTION_EXAMPLE}
                  disabled={disabled}
                />
              </li>
            );
          })}
        </ul>
        {errors.cakeSizeOptions && (
          <p className="mt-1 text-sm text-destructive">{errors.cakeSizeOptions}</p>
        )}
      </div>
    </FormSection>
  );
}
