import { describe, expect, it } from "vitest";
import { pickMapStartCenter } from "./map-start-center.util";
import { REGION_COORDINATES } from "@/apps/web-user/common/constants/region-coordinates.constant";
import { ALL_REGIONS_RESULT } from "@/apps/web-user/common/utils/region-label.util";
import type { RegionData } from "@/apps/web-user/features/store/types/region.type";

const regions: RegionData[] = [
  {
    depth1: { label: "전국", searchKeywords: ["전지역"], storeCount: 3 },
    depth2: [{ label: "전지역", searchKeywords: ["전지역"], storeCount: 3 }],
  },
  {
    depth1: { label: "전북", searchKeywords: ["전북"], storeCount: 3 },
    depth2: [
      { label: "전지역", searchKeywords: ["전지역"], storeCount: 3 },
      { label: "익산", searchKeywords: ["익산"], storeCount: 1 },
      { label: "전주", searchKeywords: ["전주"], storeCount: 2 },
    ],
  },
];
const jb = REGION_COORDINATES["전북"];

/** 내 위치가 없을 때 지도 처음 자리(2026-11-28 결정 18번) */
describe("pickMapStartCenter", () => {
  it("고른 동네가 있으면 그 동네 가운데(여러 곳이면 첫 동네)", () => {
    expect(
      pickMapStartCenter(
        {
          label: "익산 외 1곳",
          storeCount: 3,
          depth1Label: "전북",
          selectedLabels: ["익산", "전주"],
        },
        regions,
      ),
    ).toEqual(jb["익산"]);
  });

  it("시·도 전지역이면 그 안에서 가게가 가장 많은 동네", () => {
    expect(
      pickMapStartCenter({ label: "전북 전지역", storeCount: 3, depth1Label: "전북" }, regions),
    ).toEqual(jb["전주"]);
  });

  it("전체 지역이거나 고른 동네가 없으면 가게가 가장 많은 동네", () => {
    expect(pickMapStartCenter(ALL_REGIONS_RESULT, regions)).toEqual(jb["전주"]);
    expect(pickMapStartCenter(null, regions)).toEqual(jb["전주"]);
  });

  it("동네 목록도 없으면 null(부르는 쪽이 강남구)", () => {
    expect(pickMapStartCenter(null, undefined)).toBeNull();
  });
});
