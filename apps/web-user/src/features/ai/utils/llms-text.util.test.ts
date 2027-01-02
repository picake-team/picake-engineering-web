import { describe, expect, it } from "vitest";
import { SITE_BASE_URL } from "@/apps/web-user/common/constants/site.constants";
import { buildLlmsText } from "@/apps/web-user/features/ai/utils/llms-text.util";
import { visibleDesigns } from "@/apps/web-user/features/design/utils/design.util";
import type { Product } from "@/apps/web-user/features/product/types/product.type";
import { readBookingLink } from "@/apps/web-user/features/product/utils/booking-link.util";
import {
  firstEmptyStep,
  readQuoteLink,
} from "@/apps/web-user/features/quote/utils/quote-link.util";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

const NOW = new Date("2027-01-02T13:00:00+09:00");
const SHOP = {
  id: "s1",
  name: "마음케이크",
  roadAddress: "경기 수원시 장안구 장안로 1",
  minProductPrice: 70_000,
  businessCalendar: {
    weeklyClosedWeekdays: [1],
    standardOpenTime: "14:00",
    standardCloseTime: "18:30",
    dayOverrides: [],
  },
} as unknown as StoreInfo;
const CAKE = {
  id: "p1",
  name: "앙금 꽃 케이크",
  storeName: "마음케이크",
  salePrice: 70_000,
  hasExtraPrice: true,
  orderMethod: "QUOTE",
  pickupRoadAddress: "경기 수원시 장안구 장안로 1",
  cakeSizeOptions: [] as Product["cakeSizeOptions"],
} as Product;
const visible = "ENABLE";
const BOOKING_CAKE = {
  ...CAKE,
  id: "p2",
  orderMethod: "RESERVATION",
  cakeSizeOptions: [
    { id: "s1", displayName: "1호", price: 0, visible },
    { id: "s2", displayName: "2호", price: 20_000, visible },
    { id: "s3", displayName: "3호", price: 40_000, visible: "DISABLE" },
  ],
} as unknown as Product;

describe("buildLlmsText", () => {
  const text = buildLlmsText(
    { shops: [SHOP], cakes: [CAKE, BOOKING_CAKE], designs: visibleDesigns(NOW).slice(0, 2) },
    NOW,
  );

  it("무엇을 하는 곳인지, 주문하는 법, 연결 주소, 가게·케이크를 담는다", () => {
    expect(text).toMatch(/^# 픽케이크 \(Picake\)\n\n> 픽케이크\(Picake\)는 /);
    expect(text).toContain("### 견적 받기");
    expect(text).toContain("### 바로 예약");
    expect(text).toContain(`${SITE_BASE_URL}/mcp`);
    expect(text).toContain(
      "경기 수원시 장안구 장안로 1 · 70,000원부터 · 픽업할 수 있는 때 월 쉼, 화~일 14:00~18:00\n",
    );
    expect(text).toContain("마음케이크 (수원 장안구) · 70,000원~ · 견적 받기");
    expect(text.match(/\/design\/[a-z0-9-]+\?utm_source=ai/g)).toHaveLength(2);
  });

  it("목록을 받지 못했으면 없는 것처럼 빼지 않고 그렇다고 적는다", () => {
    const empty = buildLlmsText({ shops: null, cakes: [], designs: [] }, NOW);
    expect(empty).toContain("## 케이크 가게\n지금은 목록을 불러오지 못했어요.");
    expect(empty).not.toContain("## 케이크\n");
  });

  it("바로 예약 케이크는 크기마다 값을 적는다", () => {
    expect(text).toContain("70,000원~ · 바로 예약 · 크기 1호 70,000원, 2호 90,000원\n");
  });

  it("예시 주소는 화면이 그대로 읽는 모양이고 날짜가 지나지 않았다", () => {
    const find = (path: string) =>
      new URL(text.split("\n").find((line) => line.startsWith(`${SITE_BASE_URL}${path}`))!);
    const quote = readQuoteLink(find("/quote/new?").searchParams, NOW)!;
    expect(quote.init).toMatchObject({ entry: "AI", pickupDate: "2027-01-16", size: "NO1" });
    // 동네는 화면이 찾는다. 찾고 나면 바로 확인 화면이다
    expect(quote.areaQuery).toBe("서울 마포구 연남동");
    expect(firstEmptyStep(quote)).toBe(2);
    expect(readBookingLink(find("/product/").searchParams)).toEqual({
      pickup: "2027-01-16T15:00",
      size: "2호",
      options: [["맛", "초코"]],
      quantity: 1,
      note: "초 3개 주세요",
    });
  });

  it("목록을 받지 못하면 그 칸 없이 안내만 준다", () => {
    const empty = buildLlmsText({ shops: [], cakes: [], designs: [] }, NOW);
    expect(empty).not.toContain("## 케이크 가게\n");
    expect(empty).not.toContain("## 케이크\n");
    expect(empty).toContain("## 주문하는 방법");
  });
});
