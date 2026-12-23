import { describe, expect, it } from "vitest";
import { matchAddressToRegion } from "./region-match.util";
import type { RegionData } from "@/apps/web-user/features/store/types/region.type";

const region = (
  label: string,
  keywords: string[],
  depth2: { label: string; keywords: string[] }[],
): RegionData => ({
  depth1: { label, searchKeywords: keywords, storeCount: 1 },
  depth2: [
    { label: "전지역", searchKeywords: ["전지역"], storeCount: 1 },
    ...depth2.map((d) => ({ label: d.label, searchKeywords: d.keywords, storeCount: 1 })),
  ],
});

// 서버 동네 표와 같은 순서·찾는 말(광주광역시가 경기보다 앞)
const regions: RegionData[] = [
  region("서울", ["서울"], [{ label: "강남구", keywords: ["강남구"] }]),
  region("광주", ["광주"], [{ label: "동구", keywords: ["동구"] }]),
  region("세종", ["세종특별자치시"], []),
  region(
    "경기",
    ["경기"],
    [
      { label: "남양주", keywords: ["남양주시"] },
      { label: "광주", keywords: ["광주시"] },
      { label: "양주", keywords: ["양주시"] },
    ],
  ),
  region("강원", ["강원특별자치도"], [{ label: "춘천", keywords: ["춘천시"] }]),
  region("충북", ["충북"], [{ label: "청주", keywords: ["청주시"] }]),
  region("전남", ["전남"], [{ label: "순천", keywords: ["순천시"] }]),
  region("경남", ["경남"], [{ label: "창원", keywords: ["창원시"] }]),
];

/** 카카오 좌표→행정구역 주소("시·도 시·군·구", 시·도는 긴 이름)를 동네 표에 맞춘다 */
describe("matchAddressToRegion", () => {
  it("긴 시·도 이름(충청북도·전라남도·경상남도)도 짧은 이름 동네로 잡는다", () => {
    expect(matchAddressToRegion("충청북도 청주시 상당구", regions)).toMatchObject({
      depth1Label: "충북",
      label: "청주",
    });
    expect(matchAddressToRegion("전라남도 순천시", regions)).toMatchObject({
      depth1Label: "전남",
      label: "순천",
    });
    expect(matchAddressToRegion("경상남도 창원시 의창구", regions)).toMatchObject({
      depth1Label: "경남",
      label: "창원",
    });
  });

  it("경기도 광주시는 광주광역시가 아니라 경기 광주로", () => {
    expect(matchAddressToRegion("경기도 광주시", regions)).toMatchObject({
      depth1Label: "경기",
      label: "광주",
    });
    expect(matchAddressToRegion("광주광역시 동구", regions)).toMatchObject({
      depth1Label: "광주",
      label: "동구",
    });
  });

  it("남양주시는 양주가 아니라 남양주로", () => {
    expect(matchAddressToRegion("경기도 남양주시", regions)).toMatchObject({ label: "남양주" });
  });

  it("이미 맞던 이름(서울특별시·세종특별자치시·강원특별자치도)은 그대로", () => {
    expect(matchAddressToRegion("서울특별시 강남구", regions)).toMatchObject({
      depth1Label: "서울",
      label: "강남구",
    });
    expect(matchAddressToRegion("세종특별자치시 ", regions)).toMatchObject({ depth1Label: "세종" });
    expect(matchAddressToRegion("강원특별자치도 춘천시", regions)).toMatchObject({
      depth1Label: "강원",
      label: "춘천",
    });
  });

  it("전남광주통합특별시는 뒤의 구·시로 광주와 전남을 가른다(12-23 — 순천 손님이 광주로 잡혔다)", () => {
    expect(matchAddressToRegion("전남광주통합특별시 순천시", regions)).toMatchObject({
      depth1Label: "전남",
      label: "순천",
    });
    expect(matchAddressToRegion("전남광주통합특별시 동구", regions)).toMatchObject({
      depth1Label: "광주",
      label: "동구",
    });
  });

  it("동네 표에 없는 곳이면 null", () => {
    expect(matchAddressToRegion("제주특별자치도 제주시", regions)).toBeNull();
    expect(matchAddressToRegion("", regions)).toBeNull();
  });
});
