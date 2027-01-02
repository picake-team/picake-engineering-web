import { describe, expect, it, vi } from "vitest";
import type { Product } from "@/apps/web-user/features/product/types/product.type";
import type { QuoteDraft } from "@/apps/web-user/features/quote/store/quote-draft.store";

vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => undefined } });

const { EMPTY_QUOTE_DRAFT } =
  await import("@/apps/web-user/features/quote/store/quote-draft.store");
const { fillProduct, firstEmptyStep, keptQuery, quoteLinkFromDraft, readQuoteLink } =
  await import("@/apps/web-user/features/quote/utils/quote-link.util");

/** 2027-01-02(토) 오후 1시 */
const NOW = new Date("2027-01-02T13:00:00+09:00");
const read = (query: string) => readQuoteLink(new URLSearchParams(query), NOW);
const PHOTO = "https://static-production.picakes.com/uploads/a.webp";

describe("readQuoteLink — 화면 입구가 넘겨주는 값(예전과 같게)", () => {
  it("입구도 날짜도 없으면 채울 것이 없다", () => {
    expect(read("")).toBeNull();
    expect(read("utm_source=chatgpt.com")).toBeNull();
    expect(read("entry=NOPE&q=하트")).toBeNull();
  });

  it("가게 화면: 그 가게를 넣고, only=1이면 이 가게에만", () => {
    const query = "entry=STORE&storeId=s1&name=마음케이크&address=수원&lat=37.3&lng=127.01";
    expect(read(query)?.init).toMatchObject({
      entry: "STORE",
      stores: [{ key: "store:s1", storeId: "s1", name: "마음케이크", isPicakeStore: true }],
    });
    expect(read(query)?.init.onlyDesignatedStores).toBeUndefined();
    expect(read(`${query}&only=1`)?.init.onlyDesignatedStores).toBe(true);
  });

  it("지도의 입점 전 가게는 카카오 장소 번호로", () => {
    const link = read(
      "entry=MAP&kakaoPlaceId=77&name=구름베이커리&phone=02-1&placeUrl=http://place.map.kakao.com/77",
    );
    expect(link?.init.stores).toEqual([
      expect.objectContaining({ key: "place:77", kakaoPlaceId: "77", isPicakeStore: false }),
    ]);
  });

  it("상품 화면: 그 가게에만, 상품 사진과 '○○ 디자인으로 부탁드려요.'", () => {
    const params = new URLSearchParams({
      entry: "PRODUCT",
      storeId: "s1",
      name: "마음케이크",
      only: "1",
      productId: "p1",
      productName: "리본 케이크",
      photo: PHOTO,
    });
    const link = readQuoteLink(params, NOW)!;
    expect(link.init).toMatchObject({
      productId: "p1",
      onlyDesignatedStores: true,
      description: "리본 케이크 디자인으로 부탁드려요.",
      photos: [{ dataUrl: PHOTO, remoteUrl: PHOTO, parts: ["ALL"] }],
    });
    expect(link.productId).toBeNull();
    expect(link.productName).toBe("리본 케이크");

    // 바깥 그림 주소는 받지 않는다
    params.set("photo", "https://evil.example.com/a.png");
    expect(readQuoteLink(params, NOW)!.init.photos).toBeUndefined();
  });

  it("디자인 화면: 고른 디자인을 세 장까지, 가져올 것은 고른 것만", () => {
    const ids = "christmas-wreath-lettering,none";
    const link = read(`entry=DESIGN&designId=${ids}&parts=COLOR,NOPE`);
    expect(link?.init.photos).toEqual([
      expect.objectContaining({ designId: "christmas-wreath-lettering", parts: ["COLOR"] }),
    ]);
    expect(read(`entry=DESIGN&designId=${ids}`)?.init.photos?.[0].parts).toEqual(["ALL"]);
  });

  it("입구 주소에는 날짜가 없어 늘 1단계부터", () => {
    expect(firstEmptyStep(read("entry=SEARCH&q=하트 케이크")!)).toBe(1);
    expect(firstEmptyStep(read("entry=HOME&area=서울 마포구")!)).toBe(1);
  });
});

describe("readQuoteLink — AI가 채운 주소(기획 I-110)", () => {
  const FULL =
    "entry=AI&date=2027-01-10&hourFrom=14&hourTo=17&area=서울 마포구 연남동&distance=5&size=NO1" +
    "&budgetMin=30000&budgetMax=50000&q=하늘색 바탕에 곰돌이&note=견과류 알레르기";

  it("날짜·시간·거리·크기·예산·글을 모두 읽는다", () => {
    const link = read(FULL)!;
    expect(link.init).toMatchObject({
      entry: "AI",
      pickupDate: "2027-01-10",
      hourFrom: 14,
      hourTo: 17,
      distance: 5,
      size: "NO1",
      budgetMin: 30_000,
      budgetMax: 50_000,
      description: "하늘색 바탕에 곰돌이",
      requestNote: "견과류 알레르기",
    });
    // 위치는 화면이 찾는다
    expect(link.areaQuery).toBe("서울 마포구 연남동");
    expect(link.init.area).toBeUndefined();
  });

  it("entry를 빠뜨리거나 소문자로 써도 날짜가 있으면 채운다", () => {
    expect(read(FULL.replace("entry=AI&", ""))?.init).toMatchObject({ entry: null, size: "NO1" });
    expect(read(FULL.replace("entry=AI", "entry=ai"))?.init.entry).toBe("AI");
  });

  it("크기는 화면에 보이는 이름으로 써도 된다", () => {
    expect(read("entry=AI&size=도시락")?.init.size).toBe("LUNCHBOX");
    expect(read("entry=AI&size=larger")?.init.size).toBe("LARGER");
    expect(read("entry=AI&size=9호")?.init.size).toBeNull();
  });

  it("예산은 말한 금액이 드는 칸으로(얼마까지인지를 먼저 본다)", () => {
    const budget = (query: string) => {
      const { budgetMin, budgetMax } = read(`entry=AI&${query}`)!.init;
      return [budgetMin, budgetMax];
    };
    expect(budget("budgetMax=50000")).toEqual([30_000, 50_000]);
    expect(budget("budgetMax=60000")).toEqual([50_000, 70_000]);
    expect(budget("budgetMin=30000&budgetMax=100000")).toEqual([70_000, 100_000]);
    expect(budget("budgetMin=60000&budgetMax=40000")).toEqual([50_000, 70_000]);
    expect(budget("budgetMin=100000")).toEqual([100_000, 150_000]);
    expect(budget("budgetMax=20000")).toEqual([null, 30_000]);
    expect(budget("budgetMax=900000")).toEqual([150_000, null]);
    expect(budget("budgetMin=삼만원")).toEqual([null, null]);
  });

  it("지난 날·없는 날·1년 넘게 뒤는 버린다", () => {
    for (const date of ["2027-01-01", "2027-02-30", "2028-01-02", "1/10", "20270110"]) {
      expect(read(`entry=AI&date=${date}`)?.init.pickupDate).toBeUndefined();
    }
    expect(read("entry=AI&date=2028-01-01")?.init.pickupDate).toBe("2028-01-01");
  });

  it("'부터'만 오거나 끝이 앞서면 한 시간, 시각이 이상하면 아무 때나", () => {
    const hours = (query: string) => {
      const { hourFrom, hourTo } = read(`entry=AI&date=2027-01-10&${query}`)!.init;
      return [hourFrom, hourTo];
    };
    expect(hours("hourFrom=14")).toEqual([14, 15]);
    expect(hours("hourFrom=14&hourTo=12")).toEqual([14, 15]);
    expect(hours("hourFrom=23")).toEqual([23, 24]);
    expect(hours("hourFrom=25")).toEqual([undefined, undefined]);
    expect(hours("hourTo=17")).toEqual([undefined, undefined]);
  });

  it("3시간 안의 시각은 넣지 않고 시간부터 다시 고르게 한다", () => {
    const link = read("entry=AI&date=2027-01-02&hourFrom=15&size=NO1&budgetMax=50000&q=하트")!;
    expect(link).toMatchObject({ tooSoon: true, init: { pickupDate: "2027-01-02" } });
    expect(link.init.hourFrom).toBeUndefined();
    expect(firstEmptyStep(link)).toBe(1);
    expect(read("entry=AI&date=2027-01-02&hourFrom=16")).toMatchObject({
      tooSoon: false,
      init: { hourFrom: 16 },
    });
  });

  it("글은 칸에 들어가는 만큼만(이모지를 반으로 자르지 않는다)", () => {
    const { description, requestNote } = read(
      `entry=AI&q=${"가".repeat(499)}🎂🎂&note=${"나".repeat(300)}`,
    )!.init;
    expect(description).toBe("가".repeat(499));
    expect(requestNote).toHaveLength(200);
  });

  it("상품·가게는 번호만 와도 된다(화면이 이름과 사진을 찾는다)", () => {
    expect(read("entry=AI&productId=p1&q=글씨는 지수야")).toMatchObject({
      productId: "p1",
      storeId: null,
      init: { description: "글씨는 지수야" },
    });
    expect(read("entry=AI&storeId=s1&only=1")).toMatchObject({ storeId: "s1", only: true });
    // 가게 이름까지 온 주소는 바로 채운다
    expect(read("entry=AI&storeId=s1&name=마음케이크")?.storeId).toBeNull();
  });

  describe("상품을 찾으면 크기·예산은 그 상품의 칸으로", () => {
    const size = (id: string, displayName: string, price: number, topDisplayName?: string) => ({
      id,
      displayName,
      topDisplayName,
      price,
      visible: "ENABLE",
      lengthCm: 15,
    });
    const product = (...cakeSizeOptions: object[]) =>
      ({
        id: "p1",
        name: "리본 케이크",
        storeId: "s1",
        storeName: "마음케이크",
        images: [PHOTO],
        salePrice: 40_000,
        cakeSizeOptions,
      }) as unknown as Product;
    const two = product(
      size("a", "1호", 0),
      size("b", "2호", 20_000),
      size("c", "2호", 90_000, "1호"),
    );
    const fill = (query: string, item = two) =>
      fillProduct(read(`entry=AI&date=2027-01-10&productId=p1&${query}`)!, item);

    it("적힌 크기를 이름으로 찾고, 예산 칸은 그 크기의 값에서 시작한다", () => {
      const link = fill("size=2호&budgetMax=80000");
      // 2호는 6만원이라 첫 칸이 "7만원까지"다
      expect(link.init).toMatchObject({
        size: null,
        productSizeId: "b",
        sizeText: null,
        budgetMin: 70_000,
        budgetMax: 100_000,
      });
      expect(firstEmptyStep(link)).toBe(6);
      const tier = encodeURIComponent("2단 (아래 2호 + 위 1호)");
      expect(fill(`size=${tier}`).init.productSizeId).toBe("c");
    });

    it("없는 크기는 다른 크기에 적고, 안 적었으면 손님이 고른다", () => {
      const other = fill("size=3호, 15명쯤");
      expect(other.init).toMatchObject({ productSizeId: null, sizeText: "3호, 15명쯤" });
      // 예산은 안 골라도 된다
      expect(firstEmptyStep(other)).toBe(6);
      expect(firstEmptyStep(fill("budgetMax=50000"))).toBe(5);
    });

    it("크기가 하나뿐이면 그것, 크기를 안 적은 상품이면 정해 둔 칸", () => {
      expect(fill("", product(size("a", "1호", 0))).init.productSizeId).toBe("a");
      expect(fill("size=1호", product()).init).toMatchObject({ size: "NO1", productSizeId: null });
    });
  });
});

describe("firstEmptyStep — 비어 있는 첫 단계, 다 찼으면 확인", () => {
  const area = { name: "연남동", fullName: "서울 마포구 연남동", sido: "서울" };
  const full: Partial<QuoteDraft> = {
    pickupDate: "2027-01-10",
    area: { ...area, latitude: 37.56, longitude: 126.92 },
    description: "하트",
    size: "NO1",
    budgetMin: 30_000,
    budgetMax: 50_000,
  };
  const step = (over: Partial<QuoteDraft>) =>
    firstEmptyStep({ ...read("entry=AI")!, init: { ...full, ...over } });

  it("빠진 것이 있는 단계를 연다", () => {
    expect(step({})).toBe(6);
    expect(step({ pickupDate: undefined })).toBe(1);
    expect(step({ area: undefined })).toBe(2);
    expect(step({ description: "  " })).toBe(4);
    expect(step({ size: undefined })).toBe(5);
    expect(step({ budgetMin: null, budgetMax: null })).toBe(5);
    // "15만원 이상", "3만원까지"처럼 한쪽만 있어도 고른 것이다
    expect(step({ budgetMin: 150_000, budgetMax: null })).toBe(6);
  });

  it("이 가게에만이면 동네를 묻지 않는다", () => {
    expect(step({ area: undefined, onlyDesignatedStores: true })).toBe(6);
  });
});

describe("quoteLinkFromDraft — 쓰던 요청서를 다른 브라우저로", () => {
  const roundTrip = (over: Partial<QuoteDraft>) => {
    const path = quoteLinkFromDraft({ ...EMPTY_QUOTE_DRAFT, ...over });
    expect(path.startsWith("/quote/new?")).toBe(true);
    return read(path.split("?")[1]);
  };
  const area = {
    name: "함덕리",
    fullName: "제주 제주시 조천읍 함덕리",
    sido: "제주",
    latitude: 33.54,
    longitude: 126.67,
  };
  const filled: Partial<QuoteDraft> = {
    entry: "HOME",
    pickupDate: "2027-01-10",
    hourFrom: 11,
    hourTo: 14,
    area: { ...area, name: "조천읍 함덕리" },
    distance: "SIDO",
    description: '글씨는 "지수야 생일 축하해"\n색은 하늘색 & 흰색',
    requestNote: "초 2개",
    size: "MINI",
    productSizeId: null,
    sizeText: null,
    budgetMin: 150_000,
    budgetMax: null,
  };

  it("고른 것과 적은 글이 그대로 돌아오고 확인 단계부터 열린다", () => {
    const link = roundTrip(filled)!;
    expect(link.init).toEqual(filled);
    expect(link.areaQuery).toBeNull();
    expect(link.issue).toBeNull();
    expect(firstEmptyStep(link)).toBe(6);
  });

  it("들어온 곳이 없던 요청서도 이어진다", () => {
    expect(roundTrip({ ...filled, entry: null })?.init).toEqual({ ...filled, entry: null });
  });

  it("상품에서 연 요청서: 가게·상품 사진까지, 직접 올린 사진은 빠진다", () => {
    const store = { key: "store:s1", storeId: "s1", name: "마음케이크", isPicakeStore: true };
    const link = roundTrip({
      ...filled,
      entry: "PRODUCT",
      onlyDesignatedStores: true,
      stores: [store],
      productId: "p1",
      description: "리본 케이크 디자인으로 부탁드려요.",
      size: null,
      sizeText: "3호, 15명쯤",
      // 비싼 상품의 칸. 상품 값을 몰라도 고른 그대로 옮긴다
      budgetMin: 300_000,
      budgetMax: 400_000,
      photos: [
        { id: "a", dataUrl: PHOTO, remoteUrl: PHOTO, parts: ["ALL"] },
        { id: "b", dataUrl: "data:image/jpeg;base64,AAAA" },
      ],
    })!;
    expect(link.init).toMatchObject({
      onlyDesignatedStores: true,
      stores: [expect.objectContaining(store)],
      productId: "p1",
      description: "리본 케이크 디자인으로 부탁드려요.",
      productSizeId: null,
      sizeText: "3호, 15명쯤",
      budgetMin: 300_000,
      budgetMax: 400_000,
    });
    expect(link.init.photos?.map((p) => p.remoteUrl)).toEqual([PHOTO]);
    // 빠진 것이 있으면 연 화면이 알린다
    expect(link.issue).toBe("notMoved");
  });

  it("두 가게에 묻던 요청서는 상품 사진이 있어도 그 가게에만으로 바뀌지 않는다", () => {
    const store = (id: string) => ({
      key: `store:${id}`,
      storeId: id,
      name: id,
      isPicakeStore: true,
    });
    const link = roundTrip({
      ...filled,
      stores: [store("s1"), store("s2")],
      productId: "p1",
      photos: [{ id: "a", dataUrl: PHOTO, remoteUrl: PHOTO, parts: ["ALL"] }],
    })!;
    expect(link.productId).toBeNull();
    expect(link.init.onlyDesignatedStores).toBeUndefined();
    expect(link.init.stores).toHaveLength(1);
    expect(link.issue).toBe("notMoved");
  });

  it("디자인은 가져올 것까지, 사진마다 다르면 전체로", () => {
    const photo = (designId: string, parts: ("COLOR" | "SHAPE")[]) => ({
      id: designId,
      dataUrl: "",
      designId,
      parts,
    });
    const one = photo("christmas-wreath-lettering", ["COLOR"]);
    expect(roundTrip({ ...filled, photos: [one] })?.init.photos?.[0]).toMatchObject({
      designId: one.designId,
      parts: ["COLOR"],
    });
    const other = photo("heart-pink-number", ["SHAPE"]);
    const both = roundTrip({ ...filled, photos: [one, other] })?.init.photos;
    expect(both?.map((p) => p.parts)).toEqual([["ALL"], ["ALL"]]);
  });
});

describe("keptQuery", () => {
  it("어디서 왔는지(utm)만 남긴다", () => {
    const query = new URLSearchParams("entry=AI&q=글&utm_source=claude&utm_medium=mcp");
    expect(keptQuery(query)).toBe("?utm_source=claude&utm_medium=mcp");
    expect(keptQuery(new URLSearchParams("entry=HOME"))).toBe("");
  });
});
