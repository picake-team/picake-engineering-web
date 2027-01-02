import { describe, expect, it } from "vitest";
import {
  quoteAreaLabel,
  quotePickupLabel,
} from "@/apps/web-user/features/quote/utils/quote-label.util";

const NOW = new Date("2027-01-02T13:10:00+09:00");
const AREA = {
  name: "연남동",
  fullName: "서울 마포구 연남동",
  sido: "서울",
  latitude: 37.5,
  longitude: 127,
};
const store = (name: string) => ({ key: name, name, isPicakeStore: true });

describe("quotePickupLabel", () => {
  it.each([
    [{ pickupDate: "2027-01-10", hourFrom: 14, hourTo: 17 }, "1월 10일(일) 오후 2시 ~ 5시"],
    [{ pickupDate: "2027-01-10", hourFrom: null, hourTo: null }, "1월 10일(일) 아무 때나"],
    // 오늘이면 세 시간 뒤부터라 그 시각을 적는다
    [{ pickupDate: "2027-01-02", hourFrom: null, hourTo: null }, "1월 2일(토) 오후 5시 이후"],
  ])("%o → %s", (draft, label) => {
    expect(quotePickupLabel(draft, NOW)).toBe(label);
  });
});

describe("quoteAreaLabel", () => {
  const draft = { onlyDesignatedStores: false, stores: [], area: AREA, distance: 3 as const };
  it.each([
    [draft, "연남동 3km 안"],
    [{ ...draft, distance: "SIDO" as const }, "연남동 · 서울 전체"],
    [{ ...draft, stores: [store("가"), store("나")] }, "연남동 3km 안 · 가 외 1곳 + 근처 가게"],
    [{ ...draft, stores: [store("가")], area: null, onlyDesignatedStores: true }, "가에만"],
  ])("%#", (d, label) => {
    expect(quoteAreaLabel(d)).toBe(label);
  });
});
