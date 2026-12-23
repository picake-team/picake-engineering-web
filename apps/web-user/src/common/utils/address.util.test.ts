import { describe, expect, it } from "vitest";
import {
  formatAddress,
  formatAddressToDistrict,
  shortenAddress,
} from "@/apps/web-user/common/utils/address.util";

describe("formatAddress — 카드의 동네 이름", () => {
  it("구·군·시 이름에서 끝 글자를 뗀다", () => {
    expect(formatAddress("서울 마포구 연남동 1")).toBe("마포");
    expect(formatAddress("경기 가평군 청평면 1")).toBe("가평");
    expect(formatAddress("전북특별자치도 전주시 완산구 홍산로 2")).toBe("완산");
    expect(formatAddress("강원특별자치도 강릉시 경강로 1")).toBe("강릉");
    expect(formatAddress("세종특별자치시 나성동 1")).toBe("세종");
  });

  it("한 글자만 남는 구는 그대로 둔다(중 · 가게 이름)", () => {
    expect(formatAddress("서울 중구 명동길 1")).toBe("중구");
    expect(formatAddress("대구 동구 동대구로 1")).toBe("동구");
  });
});

describe("시·도 이름이 '구'로 끝나는 대구(12-23)", () => {
  it("대구를 구로 보지 않는다", () => {
    expect(formatAddress("대구 수성구 범어동 1")).toBe("수성");
    expect(formatAddress("대구 군위군 군위읍 1")).toBe("군위");
    expect(shortenAddress("대구 수성구 달구벌대로 1")).toBe("대구 수성구");
    expect(formatAddressToDistrict("대구 수성구 달구벌대로 1")).toBe("대구 수성구");
    expect(formatAddressToDistrict("대구 수성구 범어동 1")).toBe("대구 수성구 범어동");
  });
});

describe("합쳐진 전남광주통합특별시 주소(12-23)", () => {
  const gwangju = "전남광주통합특별시 서구 치평동 1176-2";
  const suncheon = "전남광주통합특별시 순천시 중앙로 100";

  it("카드에는 시·군·구 이름으로", () => {
    expect(formatAddress(gwangju)).toBe("서구");
    expect(formatAddress(suncheon)).toBe("순천");
    expect(formatAddress("전남광주통합특별시 담양군 담양읍 1")).toBe("담양");
  });

  it("짧은 주소는 광주·전남으로 시작하고 시·군·구까지 보인다", () => {
    expect(shortenAddress(gwangju)).toBe("광주 서구");
    expect(shortenAddress(suncheon)).toBe("전남 순천시");
    expect(formatAddressToDistrict(gwangju)).toBe("광주 서구 치평동");
    expect(formatAddressToDistrict(suncheon)).toBe("전남 순천시");
  });

  it("다른 주소는 그대로 줄인다", () => {
    expect(shortenAddress("서울특별시 서초구 반포동 123")).toBe("서울특별시 서초구");
    expect(shortenAddress("경기도 가평군 청평면 1")).toBe("경기도 가평군");
    expect(shortenAddress("강원특별자치도 강릉시 경강로 1")).toBe("강원특별자치도 강릉시");
    expect(shortenAddress("세종특별자치시 나성동 1")).toBe("세종특별자치시");
    expect(formatAddressToDistrict("서울특별시 강남구 역삼동 1")).toBe("서울시 강남구 역삼동");
    expect(formatAddressToDistrict("강원특별자치도 강릉시 경강로 1")).toBe("강원도 강릉시");
    expect(formatAddressToDistrict("세종특별자치시 한누리대로 1")).toBe("세종시");
  });
});
