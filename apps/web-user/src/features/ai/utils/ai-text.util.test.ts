import { describe, expect, it } from "vitest";
import {
  howToOrder,
  howToOrderFromShop,
  openDaysText,
  openHoursText,
} from "@/apps/web-user/features/ai/utils/ai-text.util";
import type { Product } from "@/apps/web-user/features/product/types/product.type";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

const visible = "ENABLE";
const CAKE = {
  orderMethod: "RESERVATION",
  salePrice: 70_000,
  cakeSizeOptions: [
    { id: "s1", displayName: "1호", price: 0, visible },
    { id: "s2", displayName: "2호", price: 20_000, visible },
    { id: "s3", displayName: "3호", price: 40_000, visible: "DISABLE" },
  ],
  customOptions: [
    {
      id: "color",
      name: "색",
      required: true,
      visible,
      choices: [
        { id: "pink", label: "핑크", price: 0, visible },
        { id: "gold", label: "금색", price: 0, visible: "DISABLE" },
      ],
    },
    { id: "text", name: "문구", required: true, visible },
    { id: "candle", name: "초", required: false, visible, choices: [] },
  ],
} as unknown as Product;

describe("howToOrder — 상품 화면을 글로만 읽는 AI·화면 읽기에 주는 글", () => {
  it("바로 예약 상품은 고를 수 있는 크기와 꼭 고를 옵션까지 준다(숨긴 것은 뺀다)", () => {
    expect(howToOrder(CAKE)).toBe(
      "바로 예약 상품이에요. 픽업 날짜와 시간·크기·옵션을 골라 신청하면 가게가 확인해요. 크기: 1호 70,000원, 2호 90,000원. 꼭 고를 옵션: 색(핑크), 문구. 케이크는 가게에 가서 받아요.",
    );
    expect(howToOrder({ ...CAKE, cakeSizeOptions: [], customOptions: [] })).toBe(
      "바로 예약 상품이에요. 픽업 날짜와 시간·크기·옵션을 골라 신청하면 가게가 확인해요. 케이크는 가게에 가서 받아요.",
    );
  });

  it("견적 받기 상품은 값을 물어보는 법을 준다", () => {
    expect(howToOrder({ ...CAKE, orderMethod: "QUOTE" })).toContain("가게가 금액을 알려 줘요.");
  });
});

describe("픽업할 수 있는 때 — 마지막 시각은 닫기 30분 전(닫는 시각에는 예약되지 않는다)", () => {
  const today = new Date(2027, 0, 2);
  const calendar = {
    weeklyClosedWeekdays: [1],
    standardOpenTime: "14:00",
    standardCloseTime: "18:30",
    dayOverrides: [{ date: "2027-01-07", isOpen: true, openTime: "10:00", closeTime: "12:00" }],
  };

  it("날짜로(openDaysText): 같은 시간이 이어지는 날은 묶고, 쉬는 날과 그날만 다른 시간은 따로 적는다", () => {
    expect(openDaysText(calendar, today)).toBe(
      "1/2(토)~1/3(일) 14:00~18:00, 1/4(월) 쉼, 1/5(화)~1/6(수) 14:00~18:00, 1/7(목) 10:00~11:30, 1/8(금)~1/10(일) 14:00~18:00, 1/11(월) 쉼, 1/12(화)~1/15(금) 14:00~18:00",
    );
  });

  it("요일로(openHoursText): 지난 날은 빼고 그날만 다른 시간을 뒤에 붙인다", () => {
    const withSpecialDays = {
      ...calendar,
      weekdayHours: [{ weekday: 6, openTime: "11:00", closeTime: "15:00" }],
      dayOverrides: [
        { date: "2027-02-06", isOpen: false, openTime: "", closeTime: "" },
        ...calendar.dayOverrides,
        { date: "2027-01-01", isOpen: false, openTime: "", closeTime: "" },
      ],
    };
    expect(openHoursText(withSpecialDays, today)).toBe(
      "월 쉼, 화~금 14:00~18:00, 토 11:00~14:30, 일 14:00~18:00. 다만 1/7(목) 10:00~11:30, 2/6(토) 쉼",
    );
    const everyDay = { ...calendar, weeklyClosedWeekdays: [], dayOverrides: [] };
    expect(openHoursText(everyDay, today)).toBe("매일 14:00~18:00");
  });

  it("긴 휴무도 끝까지, 이어지는 날은 묶어서 적는다", () => {
    const closed = (date: string) => ({ date, isOpen: false, openTime: "", closeTime: "" });
    const february = Array.from({ length: 14 }, (_, i) =>
      closed(`2027-02-${String(i + 1).padStart(2, "0")}`),
    );
    const shop = {
      ...calendar,
      weeklyClosedWeekdays: [],
      dayOverrides: [...february, closed("2027-02-16")],
    };
    expect(openHoursText(shop, today)).toBe(
      "매일 14:00~18:00. 다만 2/1(월)~2/14(일) 쉼, 2/16(화) 쉼",
    );
  });

  it("가게 화면의 안내에 들어가고, 영업시간을 모르면 그 말만 뺀다", () => {
    const shop = { businessCalendar: calendar } as unknown as StoreInfo;
    expect(howToOrderFromShop(shop, today)).toContain(
      "물어봐요. 픽업할 수 있는 때: 월 쉼, 화~일 14:00~18:00. 다만 1/7(목) 10:00~11:30. 케이크는",
    );
    expect(howToOrderFromShop({} as StoreInfo, today)).toBe(
      "상품을 골라 바로 예약하거나, 원하는 디자인으로 이 가게에 견적을 물어봐요. 케이크는 가게에 가서 받아요.",
    );
  });
});
