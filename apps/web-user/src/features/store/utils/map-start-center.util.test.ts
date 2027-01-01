import { describe, expect, it } from "vitest";
import { levelsToShow, pickMapStartCenter, pickStoreToReach } from "./map-start-center.util";
import { REGION_COORDINATES } from "@/apps/web-user/common/constants/region-coordinates.constant";
import { ALL_REGIONS_RESULT } from "@/apps/web-user/common/utils/region-label.util";
import type { RegionData } from "@/apps/web-user/features/store/types/region.type";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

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

/** 처음 자리에 가게가 안 보일 때(2027-01-02) */
describe("pickStoreToReach · levelsToShow", () => {
  const cityHall = { lat: 37.2636, lng: 127.0286 };
  const box = { minLat: 37.248, maxLat: 37.279, minLng: 127.0198, maxLng: 127.0374 };
  const store = (id: string, latitude: number, longitude: number) =>
    ({ id, latitude, longitude }) as StoreInfo;
  const north = store("north", 37.2925, 127.0105); // 시청에서 북쪽으로 3.5km
  const seoul = store("seoul", 37.56, 126.98); // 33km

  it("화면에 가게가 없으면 가장 가까운 가게", () => {
    expect(pickStoreToReach([seoul, north], cityHall, box)?.id).toBe("north");
  });

  it("이미 보이는 가게가 있으면 그대로 둔다", () => {
    expect(pickStoreToReach([north, store("here", 37.26, 127.03)], cityHall, box)).toBeNull();
  });

  it("30km보다 멀면 그대로 둔다", () => {
    expect(pickStoreToReach([seoul], cityHall, box)).toBeNull();
    expect(pickStoreToReach([], cityHall, box)).toBeNull();
  });

  it("가게가 화면 안쪽에 들어올 만큼만 넓힌다", () => {
    expect(levelsToShow(box, cityHall, { lat: 37.265, lng: 127.029 })).toBe(0);
    expect(levelsToShow(box, cityHall, { lat: 37.2925, lng: 127.0105 })).toBe(2);
  });
});
