import { describe, expect, it } from "vitest";
import {
  CakeSizeDisplayName,
  EnableStatus,
  ProductCategoryType,
  ProductType,
  type ProductResponseDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import type { NaverProductListItemDto } from "@/apps/web-seller/features/product/types/product-naver.dto";
import { newCakeSize } from "./cake-size.util";
import {
  canBulkImport,
  categoriesFromName,
  getBulkCommonProblem,
  initialBulkCommon,
  isBulkCandidate,
  toBulkCreateRequest,
  type BulkCommonValues,
} from "./naver-bulk-import.util";

// 네이버 응답을 본뜬 예시(실제 매장 데이터 아님)
const item = (over: Partial<NaverProductListItemDto> = {}): NaverProductListItemDto => ({
  itemKey: "shop-1",
  source: "SMARTSTORE",
  name: "환갑 떡케이크 2단 3호+1호",
  summary: null,
  priceText: "180,000원",
  price: 180000,
  sizeHint: { displayName: CakeSizeDisplayName.SIZE_3, description: "3호+1호 2단" },
  imageUrl: "https://shop-phinf.pstatic.net/1.jpg",
  isClosed: false,
  linkedProduct: null,
  ...over,
});

const common = (over: Partial<BulkCommonValues> = {}): BulkCommonValues => ({
  productType: ProductType.CUSTOM_CAKE,
  orderMethod: "QUOTE",
  size: newCakeSize(CakeSizeDisplayName.SIZE_1),
  origin: "쌀: 국내산",
  description: "",
  ...over,
});

const request = (
  over: Partial<NaverProductListItemDto> = {},
  values: Partial<BulkCommonValues> = {},
) =>
  toBulkCreateRequest({
    storeId: "s1",
    item: item(over),
    images: ["https://cdn/1.jpg"],
    common: common(values),
  });

describe("한꺼번에 만들 수 있는 상품", () => {
  it("사진과 가격이 있는 스마트스토어·메뉴만", () => {
    expect(canBulkImport(item())).toBe(true);
    expect(canBulkImport(item({ source: "MENU" }))).toBe(true);
    expect(canBulkImport(item({ price: null }))).toBe(false);
    expect(canBulkImport(item({ imageUrl: null }))).toBe(false);
    expect(canBulkImport(item({ isClosed: true }))).toBe(false);
  });

  it("네이버 예약 상품은 옵션이 있어 하나씩 가져온다", () => {
    expect(canBulkImport(item({ source: "BOOKING" }))).toBe(false);
  });

  it("이미 가져온 상품은 목록에는 보이고 다시 만들지는 않는다", () => {
    const linked = item({ linkedProduct: { id: "p1", name: "환갑 떡케이크" } });
    expect(isBulkCandidate(linked)).toBe(true);
    expect(canBulkImport(linked)).toBe(false);
  });
});

describe("똑같이 넣을 것", () => {
  it("만든 상품이 있으면 가장 최근 것에서 가져온다(사이즈 추가금은 빼고)", () => {
    const latest = {
      productType: ProductType.CUSTOM_CAKE,
      orderMethod: "QUOTE",
      cakeSizeOptions: [
        { ...newCakeSize(CakeSizeDisplayName.SIZE_2), id: "z", price: 9000, description: "2단" },
      ],
      productNoticeOrigin: "쌀: 국내산",
    } as unknown as ProductResponseDto;
    expect(initialBulkCommon(latest)).toEqual({
      productType: ProductType.CUSTOM_CAKE,
      orderMethod: "QUOTE",
      size: { ...newCakeSize(CakeSizeDisplayName.SIZE_2), description: "2단" },
      origin: "쌀: 국내산",
      description: "",
    });
  });

  it("없으면 1호 15cm부터, 종류·원산지는 사장님이 고른다", () => {
    const first = initialBulkCommon();
    expect(first.size).toMatchObject({ displayName: CakeSizeDisplayName.SIZE_1, lengthCm: 15 });
    expect(getBulkCommonProblem(first)).toBe("종류를 골라 주세요");
    expect(getBulkCommonProblem({ ...common(), origin: " " })).toBe("원산지를 넣어 주세요");
    expect(getBulkCommonProblem(common())).toBeNull();
  });
});

describe("toBulkCreateRequest", () => {
  it("숨김으로 만들고, 이름·가격·사진과 이름에 적힌 사이즈·분류를 넣는다", () => {
    expect(request()).toMatchObject({
      storeId: "s1",
      name: "환갑 떡케이크 2단 3호+1호",
      images: ["https://cdn/1.jpg"],
      originalPrice: 180000,
      salePrice: 180000,
      visibilityStatus: EnableStatus.DISABLE,
      orderMethod: "QUOTE",
      productNoticeOrigin: "쌀: 국내산",
      naverBizItemId: "shop-1",
      productCategoryTypes: [ProductCategoryType.THANKS, ProductCategoryType.TWO_TIER],
      cakeSizeOptions: [
        { displayName: CakeSizeDisplayName.SIZE_3, lengthCm: 21, description: "3호+1호 2단" },
      ],
    });
  });

  it("이름에 사이즈가 없으면 똑같이 넣을 사이즈", () => {
    expect(request({ sizeHint: null }).cakeSizeOptions).toEqual([common().size]);
  });

  it("기본 케이크는 예약만 받는다", () => {
    expect(request({}, { productType: ProductType.BASIC_CAKE }).orderMethod).toBe("RESERVATION");
  });

  it("메뉴는 번호가 순번뿐이라 연결을 남기지 않는다", () => {
    expect(request({ source: "MENU", itemKey: "menu-1" })).not.toHaveProperty("naverBizItemId");
  });
});

describe("categoriesFromName", () => {
  it("이름에 적힌 말만 분류로 읽는다", () => {
    expect(categoriesFromName("백일·돌 디자인 떡케이크")).toEqual([ProductCategoryType.BABY]);
    expect(categoriesFromName("돌체 라떼 케이크")).toEqual([]);
    expect(categoriesFromName("기본 케이크")).toEqual([]);
  });
});
