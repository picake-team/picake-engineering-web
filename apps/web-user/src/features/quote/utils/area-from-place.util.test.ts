import { describe, expect, it } from "vitest";
import {
  areasFromPlaces,
  isSidoName,
  regionOfAddress,
  type KakaoPlaceForArea,
} from "@/apps/web-user/features/quote/utils/area-from-place.util";

const place = (
  place_name: string,
  address_name: string,
  category_group_code = "",
): KakaoPlaceForArea => ({
  place_name,
  address_name,
  category_group_code,
  x: "127.05",
  y: "37.54",
});

describe("동 이름으로 못 찾은 말을 역·장소가 있는 동으로 (12-21 손님이 찾다 떠난 창)", () => {
  it("지하철역 → 명소 → 나머지, 같은 동은 하나만, 이름에 찾은 말이 든 곳만", () => {
    const areas = areasFromPlaces("성수", [
      place("성수족발", "서울 성동구 성수동2가 289-273"),
      place("성수대교", "서울 성동구 옥수동 484"),
      place("성수 카페거리", "서울 성동구 송정동 1", "AT4"),
      place("성수역 2호선", "서울 성동구 성수동2가 300-1", "SW8"),
      place("서울숲", "서울 성동구 성수동1가 685"),
    ]);
    expect(areas).toEqual([
      {
        name: "성수동2가",
        fullName: "서울 성동구 성수동2가",
        sido: "서울",
        latitude: 37.54,
        longitude: 127.05,
        near: "성수역 2호선",
      },
      expect.objectContaining({ name: "송정동", near: "성수 카페거리" }),
      expect.objectContaining({ name: "옥수동" }),
    ]);
    // 가게·다리 같은 곳은 동 이름만 — 목록에 남의 가게 이름이 붙지 않게
    expect(areas[2]).not.toHaveProperty("near");
  });

  it("띄어쓰기가 달라도 찾고, 도로 이름만 같은 다른 도시는 섞지 않는다", () => {
    expect(
      areasFromPlaces("배곧 신도시", [
        place("시흥배곧신도시골드클래스아파트", "경기 시흥시 배곧동 188-1"),
      ]).map((a) => a.fullName),
    ).toEqual(["경기 시흥시 배곧동"]);
    expect(
      areasFromPlaces("대학로", [place("국립금오공과대학교", "경북 구미시 양호동 1")]),
    ).toEqual([]);
    expect(areasFromPlaces("  ", [place("아무 곳", "서울 중구 명동1가 1")])).toEqual([]);
  });

  it("다섯 곳까지, 리는 읍·면과 같이", () => {
    const many = Array.from({ length: 9 }, (_, i) =>
      place(`광교 ${i}`, `경기 수원시 영통구 가${i}동 1`),
    );
    expect(areasFromPlaces("광교", many)).toHaveLength(5);
    expect(
      areasFromPlaces("함덕", [
        place("함덕해수욕장", "제주특별자치도 제주시 조천읍 함덕리 1008"),
      ])[0],
    ).toMatchObject({ name: "조천읍 함덕리", sido: "제주" });
  });

  it("지번을 떼어 동까지만", () => {
    expect(regionOfAddress("서울 마포구 서교동 348-40")).toBe("서울 마포구 서교동");
    expect(regionOfAddress("서울 용산구 용산동2가 산 1-3")).toBe("서울 용산구 용산동2가");
    expect(regionOfAddress("서울 강남구 역삼동")).toBe("서울 강남구 역삼동");
    expect(regionOfAddress("서울 중구")).toBeNull();
    // 도로 이름은 동네가 아니다. "로"로 끝나는 법정동은 세종로뿐
    expect(regionOfAddress("부산 수영구 광안해변로 219")).toBeNull();
    expect(regionOfAddress("서울 종로구 세종로 1-68")).toBe("서울 종로구 세종로");
    expect(regionOfAddress("")).toBeNull();
  });

  it("합쳐진 전남광주통합특별시는 광주·전남으로 나눠 보인다", () => {
    const [gwangju] = areasFromPlaces("상무지구", [
      place("상무지구 먹자골목", "전남광주통합특별시 서구 치평동 1", "AT4"),
    ]);
    expect(gwangju).toMatchObject({ fullName: "광주 서구 치평동", sido: "광주" });
    expect(isSidoName("전남광주통합특별시")).toBe(true);
    expect(isSidoName("전남광주")).toBe(true);
  });

  it("시·도 이름만 적으면 장소로 찾지 않는다", () => {
    for (const q of ["서울", "서울시", "서울특별시", "제주", "제주도", "경기도", "부산광역시"]) {
      expect(isSidoName(q)).toBe(true);
    }
    for (const q of ["성수", "제주시", "광주 충장로", "강남역", "세종대로"]) {
      expect(isSidoName(q)).toBe(q === "제주시");
    }
  });
});
