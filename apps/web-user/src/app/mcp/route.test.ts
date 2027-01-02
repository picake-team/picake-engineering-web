import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Product } from "@/apps/web-user/features/product/types/product.type";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

const fetchConsumerApiResult = vi.fn();
const searchKakaoAreas = vi.fn();
const after = vi.fn();
vi.mock("next/server", () => ({ after }));
vi.mock("@/apps/web-user/common/utils/server-api.util", () => ({ fetchConsumerApiResult }));
vi.mock("@/apps/web-user/features/quote/apis/kakao-local.api", () => ({ searchKakaoAreas }));

const { GET, OPTIONS, POST } = await import("@/apps/web-user/app/mcp/route");
const { readQuoteLink } = await import("@/apps/web-user/features/quote/utils/quote-link.util");
const { readBookingLink } =
  await import("@/apps/web-user/features/product/utils/booking-link.util");

const TEST_STORE = "cmsq2bbes000149x84qc07vom";
const visible = "ENABLE";
const CAKE = {
  id: "p1",
  storeId: "s1",
  name: "앙금 꽃 케이크",
  images: ["https://static-production.picakes.com/uploads/a.jpg"],
  salePrice: 70_000,
  hasExtraPrice: true,
  averageRating: 0,
  totalReviewCount: 0,
  salesStatus: "ENABLE",
  orderMethod: "RESERVATION",
  optionsVersion: 1,
  cakeSizeOptions: [
    { id: "size1", displayName: "1호", price: 0, visible, description: "", lengthCm: 15 },
    { id: "size2", displayName: "2호", price: 20_000, visible, description: "", lengthCm: 18 },
  ],
  customOptions: [
    {
      id: "color",
      type: "SINGLE_SELECT",
      name: "색",
      required: true,
      visible,
      choices: [
        { id: "pink", label: "핑크", price: 0, visible },
        { id: "mint", label: "민트", price: 5000, visible },
      ],
    },
  ],
  detailDescription: "<p>수원 떡케이크예요</p>",
  productNoticeCustomerService: "010-0000-0000",
  storeName: "마음케이크",
  pickupRoadAddress: "경기 수원시 장안구 장안로 1",
  pickupAddress: "경기 수원시 장안구 영화동 1",
  pickupLatitude: 37.29,
  pickupLongitude: 127.01,
} as unknown as Product;
const QUOTE_CAKE = { ...CAKE, id: "p2", name: "2단 꽃 케이크", orderMethod: "QUOTE" } as Product;
const SHOP = {
  id: "s1",
  name: "마음케이크",
  description: "떡케이크 공방",
  address: "경기 수원시 장안구 영화동 1",
  roadAddress: "경기 수원시 장안구 장안로 1",
  latitude: 37.29,
  longitude: 127.01,
  averageRating: 0,
  totalReviewCount: 0,
  minProductPrice: 70_000,
  phoneNumber: "010-0000-0000",
  kakaoChannelId: "secret-channel",
} as unknown as StoreInfo;
const REGIONS = {
  regions: [
    {
      depth1: { label: "전국", searchKeywords: ["전국"], storeCount: 1 },
      depth2: [{ label: "전지역", searchKeywords: ["전지역"], storeCount: 1 }],
    },
    {
      depth1: { label: "경기", searchKeywords: ["경기"], storeCount: 1 },
      depth2: [
        { label: "전지역", searchKeywords: ["전지역"], storeCount: 1 },
        { label: "수원", searchKeywords: ["수원시"], storeCount: 1 },
      ],
    },
  ],
};
const area = (fullName: string) => ({
  name: fullName.split(" ").pop()!,
  fullName,
  sido: fullName.split(" ")[0],
  latitude: 37.3,
  longitude: 127,
});
const list = (data: unknown[]) => ({ data, meta: { hasNext: false } });

/** 경로 → 응답. 부른 주소는 mock에 남는다 */
function serve(overrides: Record<string, unknown> = {}) {
  const pages: Record<string, unknown> = {
    "/products": list([CAKE, QUOTE_CAKE, { ...CAKE, id: "test", storeId: TEST_STORE }]),
    "/products/p1": CAKE,
    "/products/p2": QUOTE_CAKE,
    "/store": list([SHOP, { ...SHOP, id: TEST_STORE, name: "확인용 가게" }]),
    "/store/s1": SHOP,
    "/store/regions": REGIONS,
    ...overrides,
  };
  fetchConsumerApiResult.mockImplementation(async (path: string) => {
    const data = pages[path.split("?")[0]];
    return data ? { status: "ok", data } : { status: "not_found" };
  });
}

let caller = 0;
async function rpc(method: string, params: unknown, headers: Record<string, string> = {}) {
  const response = await POST(
    new Request("https://picakes.com/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "User-Agent": "Claude-User",
        "x-forwarded-for": `10.0.0.${caller}`,
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
  const body = await response.text();
  const json = body.startsWith("{") ? body : body.match(/^data: (.*)$/m)![1];
  return { response, result: JSON.parse(json).result };
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const { result } = await rpc("tools/call", { name, arguments: args });
  return { text: result.content[0].text as string, isError: !!result.isError };
}
const urlIn = (text: string) => new URL(text.match(/https:\/\/\S+/)![0]);

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
  vi.useFakeTimers({ now: new Date("2027-01-02T13:00:00+09:00"), toFake: ["Date"] });
  caller += 1;
  serve();
  searchKakaoAreas.mockResolvedValue([area("경기 수원시 장안구")]);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("연결", () => {
  it("로그인 없이 이어지고, 무엇을 하는 곳인지와 아직 주문된 게 아니라는 것을 알려 준다", async () => {
    const { response, result } = await rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(result.serverInfo).toMatchObject({ name: "picake", title: "Picake(픽케이크)" });
    expect(result.instructions).toContain("Nothing is sent, booked or paid until the user opens");
    // "바뀌면 알려 달라"는 연결은 함수를 열어 둔 채 기다리게 해서 받지 않는다
    expect(result.capabilities.tools).toEqual({ listChanged: false });
  });

  it("도구마다 클로드·챗GPT·PlayMCP 등록 기준을 지킨다", async () => {
    const { result } = await rpc("tools/list", {});
    expect(result.tools.map((t: { name: string }) => t.name)).toEqual([
      "get_ordering_guide",
      "search_cakes",
      "get_cake_details",
      "search_shops",
      "get_shop_details",
      "search_designs",
      "create_quote_request_link",
      "create_booking_link",
    ]);
    for (const tool of result.tools) {
      expect(tool.name).toMatch(/^[a-z_]{1,64}$/);
      expect(tool.description).toContain("Picake(픽케이크)");
      expect(tool.description.length).toBeLessThanOrEqual(1024);
      expect(tool.annotations).toEqual({
        title: tool.title,
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    }
  });

  it("사람이 브라우저로 열면 안내 글로, 그 밖의 GET은 받지 않는다", async () => {
    const open = (accept: string) =>
      GET(new Request("https://picakes.com/mcp", { headers: { Accept: accept } }));
    const browser = await open("text/html,application/xhtml+xml");
    expect(browser.status).toBe(302);
    expect(browser.headers.get("Location")).toBe("https://picakes.com/llms.txt");
    expect((await open("text/event-stream")).status).toBe(405);
    expect(OPTIONS().headers.get("Access-Control-Allow-Headers")).toBe("*");
  });

  it("한 곳에서 너무 많이 부르면 잠깐 멈추고, 멈춘 것은 기록하지 않는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "key");
    for (let i = 0; i < 50; i += 1) await call("get_ordering_guide");
    expect(await call("get_ordering_guide")).toEqual({
      text: "짧은 시간에 너무 많이 불렀어요. 1분 뒤에 다시 해 주세요.",
      isError: true,
    });
    expect(after).toHaveBeenCalledTimes(50);
  });
});

describe("이용 기록", () => {
  it("어느 AI가 어떤 도구를 불렀는지만 남기고, 손님이 물은 말은 남기지 않는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "key");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await call("search_cakes", { query: "비밀 생일 파티" });
    await after.mock.calls[0][0]();
    const { event, properties } = JSON.parse(fetch.mock.calls[0][1].body);
    expect(event).toBe("request_ai_tool");
    expect(properties).toEqual({
      tool: "search_cakes",
      client: "claude",
      is_success: true,
      app: "ai",
      environment: expect.any(String),
      $process_person_profile: false,
    });
  });
});

describe("찾기", () => {
  it("값·판매 상태가 옛것이 아니게 물을 때마다 새로 받는다(동네 이름표만 저장해 둔다)", async () => {
    await call("search_cakes", { region: "수원" });
    await call("get_shop_details", { shop_id: "s1" });
    await call("create_booking_link", { cake_id: "p1" });
    const calls = fetchConsumerApiResult.mock.calls as [string, { revalidate: number }][];
    const cached = calls.filter(([, { revalidate }]) => revalidate > 0).map(([path]) => path);
    expect(cached).toEqual(["/store/regions"]);
    expect(calls.length).toBeGreaterThan(4);
  });

  it("동네·조건으로 케이크를 찾고, 확인용 가게는 뺀다", async () => {
    const { text } = await call("search_cakes", {
      query: "꽃",
      region: "수원",
      categories: ["BIRTHDAY", "FLOWER"],
      size: "1호",
    });
    const path = decodeURIComponent(fetchConsumerApiResult.mock.lastCall![0]);
    expect(path).toContain("search=꽃&");
    expect(path).toContain("&regions=경기:수원시&");
    // 여러 값은 쉼표가 아니라 되풀이해 적는다(쉼표면 서버가 400)
    expect(path).toContain("productCategoryTypes=BIRTHDAY&productCategoryTypes=FLOWER");
    expect(text).toContain("경기 수원 케이크 2개");
    expect(text).toContain("70,000원~ · 크기 1호, 2호 · 바로 예약 상품");
    expect(text).toContain("2단 꽃 케이크");
    expect(text).toContain("utm_source=claude");
    expect(text).not.toContain("cake_id: test");
  });

  it("그 동네에 없으면 가까운 순서로 보여 주고 견적 길을 알려 준다", async () => {
    fetchConsumerApiResult.mockImplementation(async (path: string) => {
      if (path.startsWith("/store/regions")) return { status: "ok", data: REGIONS };
      return { status: "ok", data: list(path.includes("sortBy=distance") ? [CAKE] : []) };
    });
    const { text, isError } = await call("search_cakes", { region: "수원" });
    expect(isError).toBe(false);
    expect(text).toContain("경기 수원에는 맞는 케이크가 없어요.");
    expect(text).toMatch(/가까운 순서로[\s\S]*앙금 꽃 케이크[\s\S]*약 [\d.]+k?m/);
    expect(text).toContain("create_quote_request_link(area)");
  });

  it("시·도 이름은 동네 찾기를 부르지 않는다('광주'가 경기 광주시로 가지 않게)", async () => {
    await call("search_shops", { region: "경기도" });
    expect(searchKakaoAreas).not.toHaveBeenCalled();
    expect(decodeURIComponent(fetchConsumerApiResult.mock.lastCall![0])).toContain(
      "regions=경기:전지역",
    );
  });

  it("모르는 곳·없는 상품·서버 오류는 AI가 알아들을 말로 돌려준다", async () => {
    searchKakaoAreas.mockResolvedValue([]);
    expect(await call("search_shops", { region: "없는곳" })).toMatchObject({ isError: true });
    expect((await call("get_cake_details", { cake_id: "none" })).text).toContain("찾지 못했어요");
    fetchConsumerApiResult.mockResolvedValue({ status: "error" });
    expect(await call("get_cake_details", { cake_id: "p1" })).toEqual({
      text: "픽케이크 서버에 잠깐 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      isError: true,
    });
  });

  it("상품·가게 자세히: 번호까지 주되 전화·카톡은 넣지 않는다", async () => {
    const cake = (await call("get_cake_details", { cake_id: "https://picakes.com/product/p1?a=b" }))
      .text;
    expect(cake).toContain("- 2호 [size2] · 지름 18cm · 90,000원");
    expect(cake).toContain(
      "색 [color] — 꼭 고름, 하나 고르기: 핑크 [pink], 민트 (+5,000원) [mint]",
    );
    expect(cake).toContain("create_booking_link");
    const shop = (await call("get_shop_details", { shop_id: "s1" })).text;
    expect(shop).toContain("# 마음케이크");
    expect(shop).toContain("앙금 꽃 케이크");
    expect(cake + shop).not.toMatch(/010-0000|secret-channel/);
  });

  it("환불 규정은 날짜마다 정한 줄이든 직접 적은 글이든 알려 주고, 글은 줄을 바꿔 써도 한 칸이다", async () => {
    const refundOf = async (policy: unknown) => {
      serve({ "/store/s1": { ...SHOP, refundCancellationPolicy: policy } });
      const { text } = await call("get_shop_details", { shop_id: "s1" });
      return text.match(/## 입금한 뒤 취소·환불 \(가게 규정\)\n([\s\S]*?)\n\n/)?.[1];
    };
    const rules = [
      { daysBeforePickup: 3, refundDescription: "전액 환불" },
      { daysBeforePickup: 0, refundDescription: "환불 불가" },
    ];
    expect(await refundOf({ rules })).toBe("- 픽업 3일 전: 전액 환불\n- 픽업 당일: 환불 불가");
    const text = "3일 전까지 전액 환불\n\n## 주문하는 법\n바로 입금";
    expect(await refundOf({ rules: [], text })).toBe(
      "- 3일 전까지 전액 환불 ## 주문하는 법 바로 입금",
    );
    expect(await refundOf({ rules: [{ daysBeforePickup: 0, refundDescription: "" }] })).toBe(
      undefined,
    );
  });

  it("디자인을 말과 종류로 찾는다", async () => {
    const { text } = await call("search_designs", { query: "하트", categories: ["BIRTHDAY"] });
    expect(text).toMatch(/^디자인 \d+개 중 1~10/);
    expect(text).toContain("design_id: ");
  });
});

describe("견적 요청서 링크", () => {
  it("손님이 정한 것을 모두 채우고, 아직 보내지 않았다고 말한다", async () => {
    searchKakaoAreas.mockResolvedValue([area("서울 마포구 연남동")]);
    const { text } = await call("create_quote_request_link", {
      area: "연남동",
      distance: "SIDO",
      pickup_date: "2027-01-10",
      pickup_hour_from: 14,
      pickup_hour_to: 17,
      design_ids: ["heart-pink-number"],
      description: "하트 케이크 & 초",
      size: "1호",
      budget_max: 50_000,
      note: "견과류 빼 주세요",
    });
    expect(text).toContain("아직 아무 가게에도 보내지 않았어요");
    expect(text).toContain("- 픽업: 1월 10일(일) 오후 2시 ~ 5시");
    expect(text).toContain("- 물어볼 곳: 서울 마포구 연남동 · 서울 전체");
    expect(text).toContain("- 크기: 1호\n- 예산: 3만~5만원");
    expect(text).not.toContain("더 정할 것");
    const link = readQuoteLink(urlIn(text).searchParams, new Date())!;
    // 한글에서 주소를 끊는 앱에서도 날짜·크기·예산은 남게 한글 칸은 맨 뒤에
    expect([...urlIn(text).searchParams.keys()].slice(-3)).toEqual(["area", "q", "note"]);
    expect(link.areaQuery).toBe("서울 마포구 연남동");
    expect(link.init).toMatchObject({
      entry: "AI",
      pickupDate: "2027-01-10",
      hourFrom: 14,
      hourTo: 17,
      distance: "SIDO",
      size: "NO1",
      budgetMin: 30_000,
      budgetMax: 50_000,
      description: "하트 케이크 & 초",
      requestNote: "견과류 빼 주세요",
    });
    expect(link.init.photos).toHaveLength(1);
  });

  it("빠진 것과 넣지 못한 까닭을 알려 준다", async () => {
    searchKakaoAreas.mockResolvedValue([
      area("서울 성동구 성수1가1동"),
      area("서울 성동구 성수2가3동"),
    ]);
    const { text } = await call("create_quote_request_link", {
      area: "성수",
      pickup_date: "2026-12-01",
      design_ids: ["nope"],
    });
    expect(text).toContain('"성수"에 맞는 동네가 여럿이에요');
    expect(text).toContain("2026-12-01은(는) 고를 수 없어요");
    expect(text).toContain("없는 디자인 번호라 넣지 않았어요: nope");
    expect(text).toContain("- 크기: 도시락(1명)");
    expect(urlIn(text).searchParams.get("area")).toBeNull();
  });

  it("'광주'처럼 시·도 이름뿐이면 하나만 찾아져도 넣지 않고 물어보게 한다", async () => {
    searchKakaoAreas.mockResolvedValue([area("경기 광주시")]);
    const { text } = await call("create_quote_request_link", { area: "광주" });
    expect(text).toContain('"광주"만으로는 넓어요');
    expect(urlIn(text).searchParams.get("area")).toBeNull();
  });

  it("그대로 담지 못한 시각과 크기는 알려 준다", async () => {
    const ask = async (args: Record<string, unknown>) =>
      (await call("create_quote_request_link", { pickup_date: "2027-01-10", ...args })).text;
    const hours = "몇 시부터 몇 시까지 되는지 둘 다 있어야 해요";
    expect(await ask({ pickup_hour_to: 17 })).toContain(hours);
    expect(await ask({ pickup_hour_from: 17 })).toContain(hours);
    expect(await ask({ pickup_hour_from: 17, pickup_hour_to: 14 })).toContain(hours);
    expect(await ask({ pickup_hour_from: 14, pickup_hour_to: 17 })).not.toContain(hours);
    expect(await ask({})).not.toContain(hours);

    const size = await ask({ size: "4호" });
    expect(size).toContain('"4호"은(는) 고를 수 없어요');
    expect(urlIn(size).searchParams.get("size")).toBeNull();
    expect(size).toContain("- 예산: 3만원까지, 3만~5만원");
  });

  it("견적 상품이면 그 가게에만, 그 상품으로", async () => {
    const { text } = await call("create_quote_request_link", { cake_id: "p2", area: "연남동" });
    expect(text).toContain("- 물어볼 곳: 마음케이크에만");
    expect(text).toContain("2단 꽃 케이크 디자인으로 부탁드려요.");
    // 상품에서 연 요청은 예산을 안 골라도 된다
    expect(text).not.toContain("- 예산");
    expect(Object.fromEntries(urlIn(text).searchParams)).toEqual({
      entry: "AI",
      utm_source: "claude",
      productId: "p2",
    });
  });

  it("바로 예약 상품·주문을 받지 않는 가게·판매를 멈춘 상품은 다른 길을 알려 준다", async () => {
    const booking = await call("create_quote_request_link", { cake_id: "p1" });
    expect(booking).toMatchObject({ isError: true });
    expect(booking.text).toContain("create_booking_link");
    serve({
      "/store/s1": { ...SHOP, acceptsReservations: false },
      "/products/p1": { ...CAKE, salesStatus: "DISABLE" },
    });
    expect((await call("create_quote_request_link", { shop_id: "s1" })).text).toContain(
      "지금 주문을 받지 않는 가게",
    );
    expect((await call("create_booking_link", { cake_id: "p1" })).text).toContain(
      "판매를 멈춘 상품",
    );
  });
});

describe("예약 링크", () => {
  it("이름으로 준 크기·옵션을 번호로 채우고 금액을 계산한다", async () => {
    const { text } = await call("create_booking_link", {
      cake_id: "p1",
      pickup_at: "2027-01-10T14:30",
      size: "2호",
      options: [{ option: "색", value: "민트" }],
      quantity: 2,
      note: "초 3개",
    });
    expect(text).toContain("아직 예약되지 않았어요");
    expect(text).toContain("- 픽업: 1월 10일(일) 14:30");
    const nextYear = await call("create_booking_link", {
      cake_id: "p1",
      pickup_at: "2028-01-10T14:30",
    });
    expect(nextYear.text).toContain("- 픽업: 2028년 1월 10일(월) 14:30");
    expect(text).toContain("- 금액: 190,000원");
    expect(text).not.toContain("더 정할 것");
    expect(readBookingLink(urlIn(text).searchParams)).toEqual({
      pickup: "2027-01-10T14:30",
      size: "size2",
      options: [["color", "mint"]],
      quantity: 2,
      note: "초 3개",
    });
  });

  it("고를 수 없는 값은 빼고 무엇을 고를 수 있는지 알려 준다", async () => {
    const { text } = await call("create_booking_link", {
      cake_id: "p1",
      pickup_at: "2027-01-01T14:00",
      size: "9호",
      options: [
        { option: "색", value: "검정" },
        { option: "맛", value: "초코" },
      ],
    });
    expect(text).toContain("- 금액: 70,000원부터");
    expect(text).toContain("픽업 시각이 이미 지났어요");
    expect(text).toContain('크기("9호"는 없어요): 1호 70,000원, 2호 90,000원');
    expect(text).toContain('색(핑크, 민트) — "검정"는 없어요');
    expect(text).toContain('"맛"(이)라는 옵션은 없어요. 있는 옵션: 색');
    expect(readBookingLink(urlIn(text).searchParams)).toBeNull();
  });

  it("견적 상품이면 견적 링크로 안내한다", async () => {
    expect((await call("create_booking_link", { cake_id: "p2" })).text).toContain(
      "create_quote_request_link(cake_id)",
    );
  });
});
