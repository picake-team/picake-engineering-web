import { beforeEach, describe, expect, it, vi } from "vitest";

const getProductDetail = vi.fn();
const getDetail = vi.fn();
const searchAreas = vi.fn();
const areaFromCoords = vi.fn();
vi.mock("@/apps/web-user/features/product/apis/product.api", () => ({
  productApi: { getProductDetail },
}));
vi.mock("@/apps/web-user/features/store/apis/store.api", () => ({ storeApi: { getDetail } }));
vi.mock("@/apps/web-user/features/quote/apis/quote.api", () => ({
  quoteLocalApi: { searchAreas, areaFromCoords },
}));

const { readQuoteLink, firstEmptyStep } =
  await import("@/apps/web-user/features/quote/utils/quote-link.util");
const { lookUpQuoteLink, lookUpWrittenStore, needsLookup } =
  await import("@/apps/web-user/features/quote/utils/quote-link-lookup.util");

const NOW = new Date("2027-01-02T13:00:00+09:00");
const read = (query: string) => readQuoteLink(new URLSearchParams(query), NOW)!;
const area = (fullName: string) => ({
  name: fullName.split(" ").pop()!,
  fullName,
  sido: fullName.split(" ")[0],
  latitude: 37.5,
  longitude: 127,
});
const PRODUCT = {
  id: "p1",
  storeId: "s1",
  storeName: "마음케이크",
  name: "리본 케이크",
  images: ["https://static-production.picakes.com/uploads/a.webp"],
  pickupRoadAddress: "경기 수원시 장안구 송원로 1",
  pickupAddress: "경기 수원시 장안구 조원동 1",
  pickupLatitude: 37.3,
  pickupLongitude: 127.01,
};

beforeEach(() => vi.resetAllMocks());

describe("needsLookup", () => {
  it("화면 입구 주소는 기다리지 않고, 번호만 오거나 날짜까지 온 주소는 먼저 찾는다", () => {
    expect(needsLookup(read("entry=HOME&area=서울 마포구"))).toBe(false);
    expect(needsLookup(read("entry=STORE&storeId=s1&name=가게&lat=37.3&lng=127"))).toBe(false);
    expect(needsLookup(read("entry=AI&productId=p1"))).toBe(true);
    expect(needsLookup(read("entry=AI&storeId=s1"))).toBe(true);
    expect(needsLookup(read("entry=AI&date=2027-01-10&area=연남동"))).toBe(true);
    expect(needsLookup(read("entry=AI&date=2027-01-10&q=하트"))).toBe(false);
  });
});

describe("lookUpWrittenStore", () => {
  it("이름이 적혀 온 가게도 번호로 찾은 이름으로 바로잡는다(다른 가게처럼 꾸민 주소)", async () => {
    getDetail.mockResolvedValue({ id: "s1", name: "마음케이크", roadAddress: "", address: "수원" });
    const written = read("entry=STORE&storeId=s1&name=유명한 가게");
    expect(await lookUpWrittenStore(written)).toMatchObject({
      key: written.init.stores![0].key,
      name: "마음케이크",
      address: "수원",
    });
    getDetail.mockRejectedValue(new Error("404"));
    expect(await lookUpWrittenStore(written)).toBeNull();
  });

  it("가게가 없거나 이미 번호로 찾은 주소는 다시 찾지 않는다", async () => {
    getDetail.mockResolvedValue({ id: "s1", name: "마음케이크", address: "수원" });
    expect(await lookUpWrittenStore(read("entry=HOME&area=서울 마포구"))).toBeNull();
    const found = await lookUpQuoteLink(read("entry=AI&storeId=s1&only=1"));
    expect(await lookUpWrittenStore(found)).toBeNull();
    expect(getDetail).toHaveBeenCalledTimes(1);
  });
});

describe("lookUpQuoteLink", () => {
  const REST = "date=2027-01-10&size=NO1&budgetMax=50000";

  it("상품 번호만 오면 그 가게에만, 상품 사진과 손님 글까지 채워 확인 단계로", async () => {
    getProductDetail.mockResolvedValue(PRODUCT);
    const link = await lookUpQuoteLink(read(`entry=AI&productId=p1&${REST}&q=글씨는 지수야`));
    expect(link.init).toMatchObject({
      entry: "AI",
      productId: "p1",
      onlyDesignatedStores: true,
      stores: [{ storeId: "s1", name: "마음케이크", address: PRODUCT.pickupRoadAddress }],
      photos: [{ remoteUrl: PRODUCT.images[0] }],
      description: "리본 케이크 디자인으로 부탁드려요.\n글씨는 지수야",
    });
    expect(link.productName).toBe("리본 케이크");
    expect(link.issue).toBeNull();
    expect(firstEmptyStep(link)).toBe(6);
    expect(searchAreas).not.toHaveBeenCalled();
  });

  it("가게 번호: only=1이면 그 가게에만, 아니면 가게가 있는 동네까지", async () => {
    getDetail.mockResolvedValue({
      id: "s1",
      name: "마음케이크",
      roadAddress: "",
      address: "경기 수원시",
      latitude: 37.3,
      longitude: 127.01,
    });
    areaFromCoords.mockResolvedValue(area("경기 수원시 장안구 조원동"));
    const only = await lookUpQuoteLink(read(`entry=AI&storeId=s1&only=1&${REST}&q=하트`));
    expect(only.init).toMatchObject({ onlyDesignatedStores: true, stores: [{ storeId: "s1" }] });
    expect(firstEmptyStep(only)).toBe(6);

    const also = await lookUpQuoteLink(read(`entry=AI&storeId=s1&${REST}&q=하트`));
    expect(also.init.onlyDesignatedStores).toBeUndefined();
    expect(also.init.area?.name).toBe("조원동");
    expect(firstEmptyStep(also)).toBe(6);
  });

  it("동네는 적힌 이름과 같은 곳, 하나뿐이면 그곳, 여럿이면 손님이 고르게 비운다", async () => {
    const found = async (query: string, names: string[]) => {
      searchAreas.mockResolvedValue(names.map(area));
      const link = await lookUpQuoteLink(read(`entry=AI&${REST}&q=하트&area=${query}`));
      return [link.init.area?.fullName, firstEmptyStep(link)];
    };
    expect(await found("서울 마포구", ["서울 마포구", "서울 마포구 연남동"])).toEqual([
      "서울 마포구",
      6,
    ]);
    expect(await found("연남동", ["서울 마포구 연남동"])).toEqual(["서울 마포구 연남동", 6]);
    expect(await found("신사동", ["서울 강남구 신사동", "서울 은평구 신사동"])).toEqual([
      undefined,
      2,
    ]);
    expect(await found("없는동", [])).toEqual([undefined, 2]);
  });

  it("'광주'만 적으면 경기 광주시 하나만 찾아져도 고르지 않는다", async () => {
    searchAreas.mockResolvedValue([area("경기 광주시")]);
    const link = await lookUpQuoteLink(read(`entry=AI&${REST}&q=하트&area=광주`));
    expect(link.init.area).toBeUndefined();
  });

  it("상품·가게를 못 찾거나 주문을 받지 않으면 비우고 까닭을 남긴다(모르고 근처 가게에 보내지 않게)", async () => {
    getProductDetail.mockRejectedValue(new Error("404"));
    const gone = await lookUpQuoteLink(read(`entry=AI&productId=x&${REST}&q=하트`));
    expect(gone.init.stores).toBeUndefined();
    expect(gone.issue).toBe("targetFailed");
    expect(firstEmptyStep(gone)).toBe(2);

    getProductDetail.mockResolvedValue({ ...PRODUCT, salesStatus: "DISABLE" });
    const stopped = await lookUpQuoteLink(read(`entry=AI&productId=p1&${REST}`));
    expect(stopped.init.stores).toBeUndefined();
    expect(stopped.issue).toBe("targetClosed");

    getDetail.mockResolvedValue({ id: "s1", name: "마음케이크", acceptsReservations: false });
    const closed = await lookUpQuoteLink(read(`entry=AI&storeId=s1&only=1&${REST}`));
    expect(closed.init.stores).toBeUndefined();
    expect(closed.issue).toBe("targetClosed");
  });

  it("오래 걸리면 그 칸만 비우고 연다(가게는 더 기다린다)", async () => {
    vi.useFakeTimers();
    searchAreas.mockReturnValue(new Promise(() => {}));
    const slow = lookUpQuoteLink(read(`entry=AI&${REST}&q=하트&area=연남동`));
    await vi.advanceTimersByTimeAsync(4000);
    expect((await slow).init.area).toBeUndefined();

    getDetail.mockReturnValue(new Promise(() => {}));
    let opened = false;
    const slowStore = lookUpQuoteLink(read(`entry=AI&storeId=s1&only=1&${REST}&q=하트`));
    void slowStore.then(() => (opened = true));
    await vi.advanceTimersByTimeAsync(4000);
    expect(opened).toBe(false);
    await vi.advanceTimersByTimeAsync(6000);
    expect((await slowStore).issue).toBe("targetFailed");
    vi.useRealTimers();
  });
});
