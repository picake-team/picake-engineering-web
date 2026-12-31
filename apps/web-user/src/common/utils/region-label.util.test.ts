import { describe, expect, it } from "vitest";
import {
  ALL_REGIONS_LABEL,
  ALL_REGIONS_RESULT,
  getEffectiveRegion,
  getQuoteRegion,
  getRegionLabel,
} from "./region-label.util";
import { findNearestActiveRegion, type RegionMatchResult } from "./region-match.util";
import type { RegionData } from "@/apps/web-user/features/store/types/region.type";

const jeonju: RegionMatchResult = {
  label: "전주",
  storeCount: 1,
  depth1Label: "전북",
  selectedLabels: ["전주"],
};
const gangnamEmpty: RegionMatchResult = {
  label: "강남구",
  storeCount: 0,
  depth1Label: "서울",
  selectedLabels: ["강남구"],
};

/** 고른 동네로 견적을 물어볼 때(12-31) */
describe("getQuoteRegion", () => {
  it("한 곳만 골랐으면 그 이름과, 요청서가 받을 동네를 찾을 말", () => {
    expect(getQuoteRegion(gangnamEmpty)).toEqual({ name: "강남구", query: "서울 강남구" });
    // 가까운 동네를 권해 고른 값에는 selectedLabels가 없다
    const nearest = { label: "전주", storeCount: 1, depth1Label: "전북" };
    expect(getQuoteRegion(nearest)).toEqual({ name: "전주", query: "전북 전주" });
  });

  it("한 곳으로 정할 수 없으면 null", () => {
    const seoul = { storeCount: 0, depth1Label: "서울" };
    expect(getQuoteRegion(null)).toBeNull();
    expect(getQuoteRegion(ALL_REGIONS_RESULT)).toBeNull();
    expect(getQuoteRegion({ ...seoul, label: "서울" })).toBeNull();
    expect(getQuoteRegion({ ...seoul, label: "서울 전지역" })).toBeNull();
    expect(getQuoteRegion({ ...seoul, label: "마포구 외 2곳" })).toBeNull();
    const two = { ...seoul, label: "마포구 외 1곳", selectedLabels: ["마포구", "강남구"] };
    expect(getQuoteRegion(two)).toBeNull();
  });
});

/** 동네 버튼 이름(2026-11-28 결정 2번 A) */
describe("getRegionLabel", () => {
  const base = { restored: true, chosen: null, matched: null, regionsFailed: false };

  it("저장된 동네를 읽기 전이면 이름 대신 회색 막대(null)", () => {
    expect(getRegionLabel({ ...base, restored: false, chosen: jeonju })).toBeNull();
  });

  it("고른 동네가 있으면 그 이름", () => {
    expect(getRegionLabel({ ...base, chosen: jeonju, matched: gangnamEmpty })).toBe("전주");
  });

  it("고른 동네가 있어도 동네 목록을 못 불러와 거르지 못하면 전체 지역", () => {
    expect(getRegionLabel({ ...base, chosen: jeonju, regionsFailed: true })).toBe(
      ALL_REGIONS_LABEL,
    );
  });

  it("전체 지역을 골랐으면 위치로 잡힌 동네가 있어도 전체 지역", () => {
    expect(getRegionLabel({ ...base, chosen: ALL_REGIONS_RESULT, matched: jeonju })).toBe(
      ALL_REGIONS_LABEL,
    );
  });

  it("고른 동네가 없고 위치로 잡힌 동네에 가게가 있으면 그 이름", () => {
    expect(getRegionLabel({ ...base, matched: jeonju })).toBe("전주");
  });

  it("위치로 잡힌 동네에 가게가 없거나 위치가 없으면 전체 지역", () => {
    expect(getRegionLabel({ ...base, matched: gangnamEmpty })).toBe(ALL_REGIONS_LABEL);
    expect(getRegionLabel(base)).toBe(ALL_REGIONS_LABEL);
  });
});

describe("getEffectiveRegion", () => {
  it("전체 지역을 골랐으면 거르지 않는다", () => {
    expect(getEffectiveRegion(ALL_REGIONS_RESULT, jeonju)).toBeNull();
  });
  it("고른 동네 → 가게 있는 위치 동네 → 없음 순서", () => {
    expect(getEffectiveRegion(jeonju, null)).toEqual(jeonju);
    expect(getEffectiveRegion(null, jeonju)).toEqual(jeonju);
    expect(getEffectiveRegion(null, gangnamEmpty)).toBeNull();
  });
});

/** "현재 위치로"에서 가게 없는 곳이면 30km 안의 가게 있는 동네만 권한다(결정 2번 B) */
describe("findNearestActiveRegion 거리 제한", () => {
  const regions: RegionData[] = [
    {
      depth1: { label: "전국", searchKeywords: ["전지역"], storeCount: 1 },
      depth2: [{ label: "전지역", searchKeywords: ["전지역"], storeCount: 1 }],
    },
    {
      depth1: { label: "전북", searchKeywords: ["전북"], storeCount: 1 },
      depth2: [
        { label: "전지역", searchKeywords: ["전지역"], storeCount: 1 },
        { label: "전주", searchKeywords: ["전주"], storeCount: 1 },
        { label: "김제", searchKeywords: ["김제"], storeCount: 0 },
      ],
    },
    {
      depth1: { label: "서울", searchKeywords: ["서울"], storeCount: 0 },
      depth2: [{ label: "서초구", searchKeywords: ["서초구"], storeCount: 0 }],
    },
  ];
  // 김제 시청 근처(전주까지 약 24km), 서울 서초(전주까지 약 186km)
  const gimje = { lat: 35.8033, lng: 126.8808 };
  const seocho = { lat: 37.4837, lng: 127.0324 };

  it("30km 안이면 그 동네를 권한다", () => {
    expect(findNearestActiveRegion(regions, "전북", gimje.lat, gimje.lng, 30)?.label).toBe("전주");
  });

  it("30km 밖이면 권하지 않는다", () => {
    expect(findNearestActiveRegion(regions, "서울", seocho.lat, seocho.lng, 30)).toBeNull();
  });

  it("거리 제한이 있는데 내 위치를 모르면 권하지 않는다", () => {
    expect(findNearestActiveRegion(regions, "전북", null, null, 30)).toBeNull();
  });

  it("거리 제한이 없으면 예전처럼 가장 가까운 곳", () => {
    expect(findNearestActiveRegion(regions, "서울", seocho.lat, seocho.lng)?.label).toBe("전주");
  });
});
