import { describe, expect, it } from "vitest";
import {
  sidoOfAddress,
  splitMergedSido,
  withShortSido,
} from "@/apps/web-user/common/constants/sido.constant";

describe("sidoOfAddress", () => {
  it("긴 이름도 짧은 이름도 같은 시·도로", () => {
    expect(sidoOfAddress("서울특별시 강남구")).toBe("서울");
    expect(sidoOfAddress("서울 강남구")).toBe("서울");
    expect(sidoOfAddress("전북특별자치도 전주시")).toBe("전북");
    expect(sidoOfAddress("세종특별자치시 나성동")).toBe("세종");
    expect(sidoOfAddress("경기 광주시")).toBe("경기");
    expect(sidoOfAddress("")).toBe("");
  });

  it("전남광주통합특별시는 다섯 구면 광주, 시·군이면 전남(12-23)", () => {
    for (const gu of ["광산구", "남구", "동구", "북구", "서구"])
      expect(sidoOfAddress(`전남광주통합특별시 ${gu} 어느동`)).toBe("광주");
    for (const si of ["순천시", "여수시", "목포시", "담양군"])
      expect(sidoOfAddress(`전남광주통합특별시 ${si}`)).toBe("전남");
  });
});

describe("withShortSido·splitMergedSido", () => {
  it("맨 앞만 짧게 바꾼다", () => {
    expect(withShortSido("제주특별자치도 제주시 노형동")).toBe("제주 제주시 노형동");
    expect(withShortSido("전남광주통합특별시 순천시 장천동")).toBe("전남 순천시 장천동");
    expect(withShortSido("서울 마포구 연남동")).toBe("서울 마포구 연남동");
  });

  it("splitMergedSido는 합쳐진 이름만 바꾼다", () => {
    expect(splitMergedSido("전남광주통합특별시 서구 상무중앙로 3")).toBe("광주 서구 상무중앙로 3");
    expect(splitMergedSido("제주특별자치도 제주시 노형동")).toBe("제주특별자치도 제주시 노형동");
  });
});
