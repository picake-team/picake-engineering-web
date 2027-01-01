import { describe, expect, it } from "vitest";
import { changedKeys, rebaseEdits } from "@/apps/web-seller/common/utils/form-rebase.util";
import {
  copyProductIntoForm,
  defaultProductForm,
  PRODUCT_FIELD_GROUPS,
  productFormKey,
  toProductForm,
  toUpdateProductRequest,
} from "./product-form.util";
import type { ProductResponseDto } from "@/apps/web-seller/features/product/types/product.dto";

const product = {
  id: "p1",
  storeId: "s1",
  name: "딸기 생크림 케이크",
  images: ["https://cdn/a.jpg"],
  originalPrice: 40000,
  salePrice: 38000,
  salesStatus: "ENABLE",
  visibilityStatus: "ENABLE",
  cakeSizeOptions: null,
  customOptions: [],
  optionsVersion: 1,
  productType: "BASIC_CAKE",
  productCategoryTypes: [],
  searchTags: ["딸기"],
  detailDescription: null,
  naverBizItemId: null,
  naverLinkedAt: null,
  productNumber: "P-1",
  productNoticeOrigin: "국내산",
  likeCount: 0,
  averageRating: 0,
  totalReviewCount: 0,
} as unknown as ProductResponseDto;

describe("productFormKey — 상품을 다시 받아도 폼 값이 같으면 폼을 되돌리지 않는다", () => {
  it("네이버 연결·해제, 찜 수, 수정 시각만 바뀌면 열쇠가 같다", () => {
    const relinked = {
      ...product,
      naverBizItemId: "biz-1",
      naverLinkedAt: "2026-12-23T00:00:00.000Z",
      likeCount: 3,
      updatedAt: new Date(),
    } as ProductResponseDto;
    expect(productFormKey(relinked)).toBe(productFormKey(product));
  });

  it("폼 칸 값이 바뀌면 열쇠도 바뀐다", () => {
    expect(productFormKey({ ...product, salePrice: 36000 })).not.toBe(productFormKey(product));
    expect(productFormKey({ ...product, images: [] })).not.toBe(productFormKey(product));
  });

  it('빈 값은 폼 기본값으로(크기 옵션 없음 → [], 설명 없음 → "", 주문 방법 없음 → 예약)', () => {
    const form = toProductForm(product);
    expect(form.cakeSizeOptions).toEqual([]);
    expect(form.detailDescription).toBe("");
    expect(form.orderMethod).toBe("RESERVATION");
  });
});

describe("toUpdateProductRequest — 고친 칸만 보낸다", () => {
  const form = toProductForm(product);
  /** 화면을 연 때의 값(base)에서 edited로 고쳐 저장할 때 보내는 것 */
  const request = (edited: typeof form, base = form) =>
    toUpdateProductRequest(edited, changedKeys(base, edited, PRODUCT_FIELD_GROUPS));

  it("설명만 고치면 판매 상태·노출·가격은 보내지 않는다(다른 기기에서 멈춘 판매가 되살아나지 않게)", () => {
    expect(request({ ...form, detailDescription: "<p>새 설명</p>" })).toEqual({
      detailDescription: "<p>새 설명</p>",
    });
  });

  it("케이크 종류를 바꾸면 주문 받는 방법도 같이 보낸다(서버가 둘을 맞춰 본다)", () => {
    const productType = form.productType === "BASIC_CAKE" ? "CUSTOM_CAKE" : "BASIC_CAKE";
    expect(Object.keys(request({ ...form, productType } as typeof form)).sort()).toEqual([
      "orderMethod",
      "productType",
    ]);
  });

  it("사이즈를 고치면 추가 옵션도 같이 보낸다(추가금이 사이즈마다 다를 수 있다)", () => {
    const cakeSizeOptions = [...defaultProductForm.cakeSizeOptions];
    expect(Object.keys(request({ ...form, cakeSizeOptions })).sort()).toEqual([
      "cakeSizeOptions",
      "customOptions",
    ]);
  });

  it("판매가만 고쳐도 화면에 보이는 정가를 같이 보낸다(그사이 다른 기기에서 할인을 끝냈어도 막히지 않게)", () => {
    const opened = { ...form, originalPrice: 40_000, salePrice: 30_000 };
    expect(request({ ...opened, salePrice: 35_000 }, opened)).toEqual({
      originalPrice: 40_000,
      salePrice: 35_000,
    });
  });

  it("판매가를 고치는 중 새 값이 와도 정가·판매가는 한 쌍으로 남는다", () => {
    const opened = { ...form, originalPrice: 40_000, salePrice: 30_000 };
    const latest = { ...opened, originalPrice: 30_000, name: "새 이름" };
    const edited = { ...opened, salePrice: 35_000 };
    expect(rebaseEdits(opened, edited, latest, PRODUCT_FIELD_GROUPS)).toMatchObject({
      name: "새 이름",
      originalPrice: 40_000,
      salePrice: 35_000,
    });
  });
});

describe("copyProductIntoForm — 만든 상품에서 복사", () => {
  const source = {
    ...product,
    visibilityStatus: "DISABLE",
    cakeSizeOptions: [
      { id: "z1", visible: "ENABLE", displayName: "1호", lengthCm: 15, price: 0, description: "" },
    ],
    customOptions: [
      {
        id: "o1",
        type: "SELECT",
        name: "맛",
        required: true,
        choices: [
          { id: "c1", name: "백설기", price: 0 },
          { id: "c2", name: "흑임자", price: 5000, sizePrices: [{ sizeId: "z1", price: 5000 }] },
        ],
      },
    ],
    detailDescription: "<p>픽업 3일 전까지 예약</p>",
  } as unknown as ProductResponseDto;
  const form = { ...defaultProductForm, name: "새 상품", images: ["https://cdn/new.jpg"] };
  const copied = copyProductIntoForm(form, source);

  it("사진·이름과 판매·노출 상태는 새 상품 것을 그대로 둔다", () => {
    expect(copied.name).toBe("새 상품");
    expect(copied.images).toEqual(["https://cdn/new.jpg"]);
    expect(copied.visibilityStatus).toBe("ENABLE");
  });

  it("가격·사이즈·옵션·설명·원산지를 가져오고, 그 상품의 번호는 뺀다", () => {
    expect(copied.salePrice).toBe(38000);
    expect(copied.detailDescription).toBe("<p>픽업 3일 전까지 예약</p>");
    expect(copied.productNoticeOrigin).toBe("국내산");
    expect(copied.customOptions[0]).not.toHaveProperty("id");
    expect(copied.customOptions[0].choices?.[0]).toEqual({ name: "백설기", price: 0 });
  });

  it("사이즈에는 새 번호를 붙이고, 사이즈마다 다른 추가금이 그 번호를 가리킨다", () => {
    const sizeId = copied.cakeSizeOptions[0].id;
    expect(sizeId).toMatch(/^size_/);
    expect(sizeId).not.toBe("z1");
    expect(copied.customOptions[0].choices?.[1].sizePrices).toEqual([{ sizeId, price: 5000 }]);
  });
});
