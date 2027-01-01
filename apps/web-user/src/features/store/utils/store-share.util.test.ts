import { describe, expect, it } from "vitest";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";
import {
  buildStoreTitle,
  storeCakeKind,
  storeShareImage,
} from "@/apps/web-user/features/store/utils/store-share.util";

const store = (over: Partial<StoreInfo>) =>
  ({
    id: "s1",
    name: "마음샘플케이크",
    description: "수원 맞춤 디자인 떡케이크 공방입니다.",
    address: "경기 수원시 장안구 정자동 1",
    roadAddress: "경기 수원시 장안구 정자로 1",
    logoImageUrl: "https://cdn/uploads/1_aaaaaaaa_logo.jpg",
    productRepresentativeImages: [],
    ...over,
  }) as StoreInfo;
const photo = (n: number) => ({
  productId: `product-${n}`,
  imageUrl: `https://cdn/uploads/17000_0000000${n}.jpg`,
});

describe("storeCakeKind", () => {
  it("이름이나 소개에 떡케이크·앙금꽃이 있으면 떡케이크", () => {
    expect(storeCakeKind(store({}))).toBe("떡케이크");
    expect(storeCakeKind(store({ description: "앙금 플라워 전문" }))).toBe("떡케이크");
  });

  it("없으면 주문제작 케이크(소개가 비어도)", () => {
    expect(storeCakeKind(store({ description: "생크림 레터링" }))).toBe("주문제작 케이크");
    expect(storeCakeKind(store({ description: undefined }))).toBe("주문제작 케이크");
  });
});

describe("buildStoreTitle", () => {
  it("이름 - 동네 만드는 것", () => {
    expect(buildStoreTitle(store({}))).toBe("마음샘플케이크 - 수원 장안구 떡케이크");
  });
});

describe("storeShareImage", () => {
  it("사진이 세 장부터면 나란히 놓은 그림 주소, 사진이 바뀌면 주소도 바뀐다", () => {
    const three = store({ productRepresentativeImages: [photo(1), photo(2), photo(3)] });
    const changed = store({ productRepresentativeImages: [photo(1), photo(2), photo(4)] });
    expect(storeShareImage(three)).toBe("/store/s1/share-image?v=000000010000000200000003");
    expect(storeShareImage(changed)).not.toBe(storeShareImage(three));
  });

  it("세 장이 안 되면 첫 사진, 사진이 없으면 로고, 둘 다 없으면 null", () => {
    expect(storeShareImage(store({ productRepresentativeImages: [photo(1)] }))).toBe(
      photo(1).imageUrl,
    );
    expect(storeShareImage(store({}))).toBe("https://cdn/uploads/1_aaaaaaaa_logo.jpg");
    expect(storeShareImage(store({ logoImageUrl: undefined }))).toBeNull();
  });
});
