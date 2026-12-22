import { describe, expect, it } from "vitest";
import { productFormKey, toProductForm } from "./product-form.util";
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
