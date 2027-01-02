import { createHash } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { findFixtureProductId } from "./helpers/fixture-product";
import { reviewLogin } from "./helpers/review-login";

/**
 * AI가 채워 준 주소와 계정 연결(기획 I-110). AI 연결(/mcp)이 만든 링크를 손님이 열면 고른 것이 그대로 있고 마지막 단추만
 * 남는다. 여는 것만으로는 아무것도 보내지 않는다.
 */
test.describe.configure({ timeout: 60_000 });
/** 개발 서버는 처음 여는 화면을 그때 만든다 */
const FIRST_OPEN = { timeout: 20_000 };

const kstDate = (daysLater: number) =>
  new Date(Date.now() + daysLater * 86_400_000 + 9 * 3_600_000).toISOString().slice(0, 10);
/** "1월 9일(토)"의 앞부분 */
const dayLabel = (ymd: string) => `${Number(ymd.slice(5, 7))}월 ${Number(ymd.slice(8))}일`;

/** AI처럼 도구를 부른다 */
async function callTool(request: APIRequestContext, name: string, args: object): Promise<string> {
  const response = await request.post("/mcp", {
    headers: { Accept: "application/json, text/event-stream" },
    data: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
  });
  const { result } = JSON.parse((await response.text()).match(/^data: (.*)$/m)![1]);
  expect(result.isError, result.content[0].text).toBeFalsy();
  return result.content[0].text;
}

/** 답에 든 링크를 이 시험 서버에서 연다 */
async function openLink(page: Page, answer: string) {
  const { pathname, search } = new URL(answer.match(/https?:\/\/\S+/)![0]);
  await page.goto(pathname + search);
}

/** 서버로 보낸 예약·견적 요청(없어야 한다) */
function watchSends(page: Page): string[] {
  const sends: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && /\/(orders|quote-requests)$/.test(r.url())) sends.push(r.url());
  });
  return sends;
}

const quoteRow = (page: Page, text: string) => page.getByText(text, { exact: true });

test("예약 링크: 다 채웠으면 예약 확인부터, 덜 채웠으면 빠진 것만 고른다", async ({
  page,
  request,
}) => {
  const sends = watchSends(page);
  const cake_id = await findFixtureProductId(request);
  const pickup = kstDate(3);
  const answer = await callTool(request, "create_booking_link", {
    cake_id,
    pickup_at: `${pickup}T14:00`,
    size: "미니",
    options: [
      { option: "맛", value: "바닐라" },
      { option: "레터링 문구", value: "생일 축하해" },
    ],
    note: "초 3개 주세요",
  });
  expect(answer).toContain("- 금액: 32,000원");

  await openLink(page, answer);
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("예약 확인")).toBeVisible(FIRST_OPEN);
  await expect(sheet.getByText(/\) · 오후 2:00$/)).toBeVisible();
  await expect(sheet.getByText("맛 : 바닐라 (+2,000원)")).toBeVisible();
  await expect(sheet.getByText("레터링 문구 : 생일 축하해")).toBeVisible();
  await expect(sheet.getByText("요청사항 : 초 3개 주세요")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "로그인하고 예약신청" })).toBeVisible();
  // 새로 고쳐도 다시 열리지 않게 내용은 주소에서 지우고, 어디서 왔는지만 남긴다
  expect(new URL(page.url()).search).toBe("?entry_point=ai&utm_source=ai");

  await openLink(page, await callTool(request, "create_booking_link", { cake_id, size: "미니" }));
  await expect(sheet.getByText("상품 옵션 선택")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "사이즈 선택" })).toContainText("미니");
  await expect(sheet.getByText("픽업할 날짜와 시간을 선택해주세요")).toBeVisible();
  expect(sends).toEqual([]);
});

test("견적 링크: 확인 화면이 바로 열리고, 새 링크는 손님이 고친 것이 없을 때만 묻지 않고 바꾼다", async ({
  page,
  request,
}) => {
  const sends = watchSends(page);
  const cake = await callTool(request, "get_cake_details", {
    cake_id: await findFixtureProductId(request),
  });
  const ask = {
    shop_id: cake.match(/shop_id: (\w+)/)![1],
    description: "하트 모양 분홍 케이크",
    size: "1호",
    budget_max: 50_000,
  };
  const makeLink = (daysLater: number) =>
    callTool(request, "create_quote_request_link", { ...ask, pickup_date: kstDate(daysLater) });

  await openLink(page, await makeLink(7));
  await expect(page.getByText("이대로 보낼까요?")).toBeVisible(FIRST_OPEN);
  await expect(page.getByText(dayLabel(kstDate(7)))).toBeVisible();
  await expect(quoteRow(page, "E2E 테스트 스토어에만")).toBeVisible();
  await expect(quoteRow(page, "하트 모양 분홍 케이크")).toBeVisible();
  await expect(quoteRow(page, "1호")).toBeVisible();
  await expect(quoteRow(page, "3만~5만원")).toBeVisible();
  expect(new URL(page.url()).search).toBe("?utm_source=ai");

  // AI와 이야기하며 날짜를 바꿔 다시 받은 링크
  await openLink(page, await makeLink(8));
  await expect(page.getByText(dayLabel(kstDate(8)))).toBeVisible();

  // 손님이 고친 뒤에는 쓰던 것을 지키고 먼저 묻는다
  await page.getByRole("button", { name: "고치기" }).last().click();
  await page.getByRole("button", { name: /^2호/ }).click();
  await openLink(page, await makeLink(9));
  const dialog = page.getByRole("dialog", { name: "쓰던 요청서가 있어요" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "이어 쓰기" }).click();
  await expect(page.getByRole("button", { name: /^2호/ })).toBeVisible();
  expect(sends).toEqual([]);
});

test("견적 주소에 다른 가게 이름을 적어도 번호로 찾은 가게 이름을 보여 준다", async ({
  page,
  request,
}) => {
  const cake_id = await findFixtureProductId(request);
  const cake = await callTool(request, "get_cake_details", { cake_id });
  const storeId = cake.match(/shop_id: (\w+)/)![1];
  await page.goto(
    `/quote/new?entry=STORE&storeId=${storeId}&name=유명한+가게&only=1&date=${kstDate(7)}&q=하트&size=1호&budgetMax=50000`,
  );
  await expect(quoteRow(page, "E2E 테스트 스토어에만")).toBeVisible(FIRST_OPEN);
});

test("연결 없이 안내 글(/llms.txt)만 보고 만든 견적 주소도 이름만 온 동네를 찾아 채운다", async ({
  page,
}) => {
  await page.route(/\/api\/kakao-local\?.*type=area/, (route) =>
    route.fulfill({
      json: {
        items: [
          {
            name: "연남동",
            fullName: "서울 마포구 연남동",
            sido: "서울",
            latitude: 37.56,
            longitude: 126.92,
          },
        ],
      },
    }),
  );
  await page.goto(
    `/quote/new?entry=AI&date=${kstDate(7)}&hourFrom=14&hourTo=17&size=1호&budgetMin=50000&budgetMax=70000&area=서울+마포구+연남동&q=하트+케이크`,
  );
  await expect(page.getByText("이대로 보낼까요?")).toBeVisible(FIRST_OPEN);
  await expect(quoteRow(page, "연남동 3km 안")).toBeVisible();
  await expect(quoteRow(page, "5만~7만원")).toBeVisible();
});

test("계정 연결: 손님이 허락한 AI만 내 예약을 보고, 설정에서 끊으면 바로 막힌다", async ({
  page,
  context,
  request,
}) => {
  const callback = "https://claude.ai/api/mcp/auth_callback";
  await context.route("https://claude.ai/**", (route) => route.fulfill({ body: "" }));
  const myBookings = (accessToken?: string) =>
    request.post("/mcp", {
      headers: {
        Accept: "application/json, text/event-stream",
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      data: {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "list_my_bookings", arguments: {} },
      },
    });
  // 로그인 없이 부르면 어디서 허락받는지 알려 준다
  const refused = await myBookings();
  expect(refused.status()).toBe(401);
  expect(refused.headers()["www-authenticate"]).toContain("/.well-known/oauth-protected-resource");
  const server = await (await request.get("/.well-known/oauth-authorization-server")).json();
  const { client_id } = await (
    await request.post(server.registration_endpoint, { data: { redirect_uris: [callback] } })
  ).json();

  await reviewLogin(page);
  const code_verifier = "e2e-verifier".padEnd(43, "0");
  const ask = new URLSearchParams({
    response_type: "code",
    client_id,
    redirect_uri: callback,
    code_challenge: createHash("sha256").update(code_verifier).digest("base64url"),
    code_challenge_method: "S256",
  });
  await page.goto(`/ai/connect?${ask}`);
  await expect(
    page.getByRole("heading", { name: "Claude에 내 픽케이크 계정을 연결할까요?" }),
  ).toBeVisible(FIRST_OPEN);
  await page.getByRole("button", { name: "동의하고 연결하기" }).click();
  await page.waitForURL(/^https:\/\/claude\.ai\/.*[?&]code=/);
  const code = new URL(page.url()).searchParams.get("code")!;
  const { access_token } = await (
    await request.post(server.token_endpoint, {
      form: {
        grant_type: "authorization_code",
        code,
        code_verifier,
        client_id,
        redirect_uri: callback,
      },
    })
  ).json();
  expect(await (await myBookings(access_token)).text()).toContain("예약");

  await page.goto("/mypage/setting/ai");
  await page.getByRole("button", { name: "연결 끊기" }).click(FIRST_OPEN);
  await page.getByRole("dialog").getByRole("button", { name: "연결 끊기" }).click();
  await expect(page.getByText("연결된 AI")).toHaveCount(0);
  expect((await myBookings(access_token)).status()).toBe(401);
});
