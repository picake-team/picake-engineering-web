import { describe, expect, it } from "vitest";
import {
  CustomOptionType,
  VisibleStatus,
  type CakeSizeOption,
  type CustomOption,
} from "@/apps/web-user/features/product/types/product.type";
import {
  bookingLinkFromItem,
  bookingToDraft,
  buildBookingHref,
  readBookingLink,
  resolveBooking,
  withoutBooking,
  type BookingLink,
} from "./booking-link.util";

const visible = VisibleStatus.ENABLE;
const size = (id: string, displayName: string, price: number): CakeSizeOption => ({
  id,
  displayName,
  price,
  visible,
  description: "",
  lengthCm: 12,
});
const FLAVOR: CustomOption = {
  id: "flavor",
  type: CustomOptionType.SINGLE_SELECT,
  name: "맛",
  required: true,
  visible,
  choices: [
    {
      id: "choco",
      label: "초코, 바닐라",
      price: 1000,
      sizePrices: [
        { sizeId: "s1", price: 1000 },
        { sizeId: "s2", price: 2000 },
      ],
      visible,
    },
    { id: "milk", label: "우유", price: 0, visible },
    { id: "hidden", label: "품절 맛", price: 0, visible: VisibleStatus.DISABLE },
  ],
};
const TOPPING: CustomOption = {
  id: "topping",
  type: CustomOptionType.MULTI_SELECT,
  name: "토핑",
  required: false,
  visible,
  maxSelect: 2,
  choices: ["딸기", "블루베리", "무화과"].map((label) => ({
    id: label,
    label,
    price: 500,
    visible,
  })),
};
const LETTERING: CustomOption = {
  id: "lettering",
  type: CustomOptionType.TEXT,
  name: "레터링 문구",
  required: true,
  visible,
  maxLength: 10,
};
const PHOTO: CustomOption = {
  id: "photo",
  type: CustomOptionType.IMAGE,
  name: "참고 사진",
  required: false,
  visible,
};
const PRODUCT = {
  id: "p1",
  optionsVersion: 3,
  salePrice: 30_000,
  cakeSizeOptions: [
    size("s1", "1호", 0),
    size("s2", "2호", 10_000),
    { ...size("s3", "3호", 20_000), visible: VisibleStatus.DISABLE },
  ],
  customOptions: [FLAVOR, TOPPING, LETTERING, PHOTO],
};
/** 화요일 휴무, 11:00~18:00 */
const CALENDAR = {
  weeklyClosedWeekdays: [2],
  standardOpenTime: "11:00",
  standardCloseTime: "18:00",
  weekdayHours: [],
  dayOverrides: [],
};
/** 2027-01-02(토) 오후 1시(한국 시계로 맞춘 Date) */
const NOW = new Date(2027, 0, 2, 13);

const read = (query: string) => readBookingLink(new URLSearchParams(query))!;
const resolve = (query: string, product = PRODUCT) =>
  resolveBooking(read(query), product, CALENDAR, NOW);
const reasons = (query: string) =>
  resolve(query).issues.map((i) =>
    [i.field, "option" in i ? i.option?.id : undefined, i.reason].filter(Boolean).join(":"),
  );
const FULL = "pickup=2027-01-09T14:00&size=s2&opt.flavor=choco&opt.lettering=지수야 축하해";

describe("readBookingLink", () => {
  it("예약 내용이 없으면 보통 상품 화면", () => {
    expect(readBookingLink(new URLSearchParams("entry_point=ai&utm_source=claude"))).toBeNull();
    expect(readBookingLink(new URLSearchParams("from=link"))).toBeNull();
  });

  it("수량이나 요청사항만 와도 읽는다", () => {
    expect(read("quantity=3")).toMatchObject({ quantity: 3, pickup: null, options: [] });
    expect(read("note=초 2개")).toMatchObject({ quantity: 1, note: "초 2개" });
  });

  it("수량은 1~999, 요청사항은 200자까지", () => {
    expect(read(`${FULL}&quantity=2&note=초 2개`)).toMatchObject({ quantity: 2, note: "초 2개" });
    for (const quantity of ["0", "-1", "1.5", "1000", "두개"])
      expect(read(`${FULL}&quantity=${quantity}`).quantity).toBe(1);
    expect(read(`${FULL}&note=${"가".repeat(300)}`).note).toHaveLength(200);
  });
});

describe("resolveBooking", () => {
  it("다 채운 주소: 사이즈마다 다른 추가금·수량까지 계산하고 빠진 것이 없다", () => {
    const booking = resolve(`${FULL}&opt.topping=딸기,무화과&quantity=2`);
    expect(booking.issues).toEqual([]);
    expect(booking.pickupAt).toEqual(new Date(2027, 0, 9, 14));
    expect(booking.item).toMatchObject({
      sizeId: "s2",
      sizeName: "2호",
      selections: {
        flavor: { choiceIds: ["choco"] },
        topping: { choiceIds: ["딸기", "무화과"] },
        lettering: { text: "지수야 축하해" },
      },
      optionsPrice: 3000,
      quantity: 2,
    });
    expect(booking.totalPrice).toBe((30_000 + 10_000 + 3000) * 2);
  });

  it("사이즈·옵션은 화면에 보이는 이름으로 써도 된다(이름에 쉼표가 있어도)", () => {
    const query = new URLSearchParams({
      pickup: "2027-01-09 14:30",
      size: "2호",
      "opt.맛": "초코, 바닐라",
      "opt.토핑": "딸기, 무화과",
      "opt.레터링 문구": "축하해",
    });
    const booking = resolveBooking(readBookingLink(query)!, PRODUCT, CALENDAR, NOW);
    expect(booking.issues).toEqual([]);
    expect(booking.item.selections).toMatchObject({
      flavor: { choiceIds: ["choco"] },
      topping: { choiceIds: ["딸기", "무화과"] },
    });
  });

  it('AI 안내 글에 보이는 "이름 [번호]"를 그대로 적어도 된다', () => {
    const query = new URLSearchParams({
      size: "2호 [s2]",
      "opt.맛 [flavor]": "우유 [milk]",
      "opt.토핑": "딸기 [딸기], 무화과",
    });
    const { item } = resolveBooking(readBookingLink(query)!, PRODUCT, CALENDAR, NOW);
    expect(item.sizeId).toBe("s2");
    expect(item.selections).toMatchObject({
      flavor: { choiceIds: ["milk"] },
      topping: { choiceIds: ["딸기", "무화과"] },
    });
  });

  it("같은 옵션을 두 번 적어도 모두 담는다", () => {
    const booking = resolve(`${FULL}&opt.topping=딸기&opt.토핑=블루베리`);
    expect(booking.issues).toEqual([]);
    expect(booking.item.selections.topping).toEqual({ choiceIds: ["딸기", "블루베리"] });
    expect(booking.totalPrice).toBe(30_000 + 10_000 + 3000);
    expect(reasons(`${FULL}&opt.맛=우유`)).toEqual(["option:flavor:tooMany"]);
  });

  it("뒤에 붙은 설명을 뺀 이름도 하나뿐이면 알아듣고, 여럿이거나 가운데서 잘린 이름은 비운다", () => {
    const choices = [
      "1번 핑크 (첫 번째 사진)",
      "3번 핑크 (세 번째 사진)",
      "초코 크림",
      "초코 시트",
    ];
    const color = {
      ...FLAVOR,
      id: "color",
      name: "기본 디자인 색감",
      choices: choices.map((label) => ({ id: label, label, price: 0, visible })),
    };
    const product = { ...PRODUCT, customOptions: [color] };
    const pick = (value: string) => {
      const params = new URLSearchParams({ "opt.기본 디자인": value });
      return resolveBooking(readBookingLink(params)!, product, CALENDAR, NOW).item.selections.color;
    };
    expect(pick("1번 핑크")).toEqual({ choiceIds: [choices[0]] });
    expect(pick("3번  핑크(세 번째 사진)")).toBeUndefined();
    for (const value of ["핑크", "1", "1번 핑", "초코", "("]) expect(pick(value)).toBeUndefined();
  });

  it("픽업: 지난 때·쉬는 날·영업시간 밖·30분이 아닌 시각·없는 날은 비운다", () => {
    const pickup = (value: string) => {
      const { pickupAt, issues } = resolve(FULL.replace("2027-01-09T14:00", value));
      expect(pickupAt).toBeNull();
      return issues.map((i) => i.reason);
    };
    expect(pickup("2027-01-02T12:30")).toEqual(["past"]);
    expect(pickup("2027-01-05T14:00")).toEqual(["closed"]);
    expect(pickup("2027-01-09T10:30")).toEqual(["hours"]);
    expect(pickup("2027-01-09T18:00")).toEqual(["hours"]);
    expect(pickup("2027-01-09T14:10")).toEqual(["step"]);
    expect(pickup("2027-02-30T14:00")).toEqual(["format"]);
    expect(pickup("토요일 2시")).toEqual(["format"]);
    expect(pickup("")).toEqual(["missing"]);
  });

  it("영업시간을 모르면 날짜만 보고 서버가 예약할 때 본다", () => {
    const query = FULL.replace("2027-01-09", "2027-01-05");
    expect(resolveBooking(read(query), PRODUCT, undefined, NOW).issues).toEqual([]);
  });

  it("없는 값·숨긴 값·너무 많이 고른 것·긴 글·빠진 필수 옵션을 알려 주고 그 칸만 비운다", () => {
    expect(reasons("pickup=2027-01-09T14:00")).toEqual([
      "size:missing",
      "option:flavor:missing",
      "option:lettering:missing",
    ]);
    expect(reasons(FULL.replace("size=s2", "size=s3"))).toEqual(["size:unknown"]);
    expect(reasons(FULL.replace("choco", "hidden"))).toEqual(["option:flavor:unknown"]);
    expect(reasons(`${FULL}&opt.topping=딸기,블루베리,무화과`)).toEqual(["option:topping:tooMany"]);
    expect(reasons(FULL.replace("지수야 축하해", "가".repeat(11)))).toEqual([
      "option:lettering:tooLong",
    ]);
    expect(reasons(`${FULL}&opt.sugar=없음`)).toEqual(["option:unknown"]);
    expect(reasons(`${FULL}&opt.photo=https://x.com/a.png`)).toEqual(["option:photo:photo"]);
  });

  it("필수 사진은 주소로 채울 수 없어 손님이 올리게 남긴다", () => {
    const product = { ...PRODUCT, customOptions: [{ ...PHOTO, required: true }] };
    expect(resolve("pickup=2027-01-09T14:00&size=s1", product).issues).toEqual([
      expect.objectContaining({ field: "option", reason: "photo" }),
    ]);
  });
});

describe("bookingToDraft", () => {
  it("다 찼으면 예약 확인부터, 아니면 채운 것만 담아 옵션 고르기부터. 동의는 비워 둔다", () => {
    const full = bookingToDraft(resolve(FULL), PRODUCT);
    expect(full).toMatchObject({
      productId: "p1",
      optionsVersion: 3,
      orderItems: [{ sizeId: "s2" }],
      agreements: { payment: false, refund: false, optionChange: false },
    });
    expect(new Date(full.selectedDate!)).toEqual(new Date(2027, 0, 9, 14));
    expect(full.openItem).toBeUndefined();

    const partial = bookingToDraft(resolve("size=s1&opt.flavor=milk&quantity=2"), PRODUCT);
    expect(partial).toMatchObject({
      selectedDate: null,
      orderItems: [],
      openItem: { sizeId: "s1", selections: { flavor: { choiceIds: ["milk"] } }, quantity: 2 },
    });
  });
});

describe("주소 만들기", () => {
  const LINK: BookingLink = {
    pickup: "2027-01-09T14:00",
    size: "s2",
    options: [
      ["flavor", "choco"],
      ["topping", "딸기,무화과"],
      ["lettering", '"사랑해" & 축하'],
    ],
    quantity: 2,
    note: "초 2개 = 숫자초",
  };

  it("만든 주소를 그대로 읽는다", () => {
    const href = buildBookingHref("p1", LINK, { entry_point: "ai", utm_source: "claude" });
    expect(href.startsWith("/product/p1?entry_point=ai&utm_source=claude&pickup=")).toBe(true);
    expect(read(href.split("?")[1])).toEqual(LINK);
    const twice = { ...LINK, options: [...LINK.options, ["topping", "블루베리"]] } as BookingLink;
    expect(read(buildBookingHref("p1", twice).split("?")[1])).toEqual(twice);
  });

  it("예약 창에서 고른 내용으로도 만든다(로그인이 튕겨 Safari로 넘길 때)", () => {
    const { pickupAt, item } = resolveBooking(LINK, PRODUCT, CALENDAR, NOW);
    expect(bookingLinkFromItem(pickupAt, item)).toEqual(LINK);
  });

  it("예약 내용을 지우고 어디서 왔는지만 남긴다", () => {
    const query = buildBookingHref("p1", LINK, { entry_point: "ai", utm_source: "claude" });
    expect(withoutBooking(new URLSearchParams(query.split("?")[1]))).toBe(
      "?entry_point=ai&utm_source=claude",
    );
    expect(withoutBooking(new URLSearchParams("pickup=x&size=1"))).toBe("");
  });
});
