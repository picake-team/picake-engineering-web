/**
 * PC(1440) 사장님 화면(기획 I-54): 왼쪽 메뉴, 홈, 주문 목록 | 상세와 처리(확인·확정·취소·노쇼·환불 완료), 찾기, 엑셀,
 * 주문서 인쇄, 상품 표·판매 스위치, 상품 등록 미리보기, 주문 적기·고치기·지우기, 캘린더 그날만 영업 바꾸기,
 * 채팅 목록 | 대화·보내기, 알림 설정 "이 컴퓨터", PC 가운데 창.
 * 심사용 가게의 상태별 예시 주문을 쓴다. 탭 하나에서 메뉴를 눌러 옮겨 다닌다(helpers.ts openSeller).
 */
import fs from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import {
  api,
  dayButton,
  dayInMonthsFromToday,
  expectNoSideScroll,
  kstKey,
  monthDiff,
  openSeller,
  settledBox,
} from "./helpers";

let context: BrowserContext;
let page: Page;
let storeId = "";

test.beforeAll(async ({ browser }, testInfo) => {
  ({ context, page, storeId } = await openSeller(browser, testInfo));
});

test.afterAll(async () => {
  await context?.close();
});

const menu = () => page.getByRole("navigation", { name: "스토어 메뉴" });
const openMenu = (name: string) =>
  menu()
    .getByRole("link", { name: new RegExp(`^${name}`) })
    .click();
const pageTitle = (name: string) => page.getByRole("heading", { name, exact: true, level: 1 });

test("왼쪽 메뉴와 홈(숫자 칸·주간 보기·처리할 일)", async () => {
  for (const name of ["홈", "주문", "캘린더", "상품", "채팅", "통계", "스토어"]) {
    await expect(menu().getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: /^알림/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "설정", exact: true })).toBeVisible();
  // 휴대폰 아래 탭은 PC에 없다
  await expect(page.getByRole("navigation", { name: "아래 탭" })).toHaveCount(0);

  await expect(pageTitle("홈")).toBeVisible();
  await expect(page.getByText("이번 주 매출")).toBeVisible();
  await expect(page.getByText("이번 주 방문한 손님")).toBeVisible();
  await expect(page.getByRole("list", { name: "이번 주 픽업" }).getByRole("listitem")).toHaveCount(
    7,
  );
  await expect(page.getByRole("heading", { name: /처리할 일/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /예약 확인/ })).toBeVisible();
  await expectNoSideScroll(page);
});

test("주문: 줄을 누르면 오른쪽에 상세, 상세에서 금액을 더해 예약 확인", async () => {
  await openMenu("주문");
  await expect(pageTitle("주문")).toBeVisible();
  await page.locator('section[aria-labelledby="group-confirm"] [role="row"] a').first().click();
  await expect(page).toHaveURL(new RegExp(`/stores/${storeId}/orders/[^/?]+`));
  await expect(page.getByRole("heading", { name: "주문 상세" })).toBeVisible();
  // 목록은 그대로 옆에 남아 있고(두 칸), 상세에는 뒤로가 없다
  await expect(page.getByRole("table", { name: "주문 목록" })).toBeVisible();
  await expect(page.getByRole("button", { name: "뒤로" })).toHaveCount(0);

  await page.getByRole("button", { name: "예약 확인", exact: true }).last().click();
  const dialog = page.getByRole("dialog", { name: "예약을 확인할까요?" });
  await expect(dialog).toBeVisible();
  // 상담하며 정한 추가 금액: 금액만 적으면 아직 누를 수 없고, 내용까지 적으면 손님이 낼 금액에 더해진다
  const orderId = new URL(page.url()).pathname.split("/").pop();
  const { totalPrice, updatedAt } = await api<{ totalPrice: number; updatedAt: string }>(
    `/orders/${orderId}`,
  );
  const won = (price: number) => `${price.toLocaleString("ko-KR")}원`;
  const confirm = dialog.getByRole("button", { name: "예약 확인" });
  await expect(dialog.getByText(won(totalPrice), { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "금액 더하기" }).click();
  await dialog.getByLabel("추가 금액").fill("8000");
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel("추가 내용 (필수)").fill("꽃 추가");
  await expect(dialog.getByText(won(totalPrice + 8000), { exact: true })).toBeVisible();

  // 보는 사이 손님이 예약을 바꿔 막히면 창이 닫힌다. 다시 열면 적은 금액이 그대로 — 비어 있으면 금액 없이 확인하게 된다
  const isStatusChange = (url: string) => url.endsWith(`/orders/${orderId}/status`);
  await page.route(
    (url) => isStatusChange(url.href),
    (route) =>
      route.fulfill({ status: 400, json: { data: { message: "손님이 방금 예약을 바꿨어요." } } }),
    { times: 1 },
  );
  await confirm.click();
  await expect(page.getByText("손님이 방금 예약을 바꿨어요.")).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "예약 확인", exact: true }).last().click();
  await expect(dialog.getByText(won(totalPrice + 8000), { exact: true })).toBeVisible();

  // 창을 열 때 본 예약의 시각을 같이 보내야 서버가 그사이 바뀐 예약을 막을 수 있다
  const sent = page.waitForRequest((r) => r.method() === "PATCH" && isStatusChange(r.url()));
  await confirm.click();
  expect((await sent).postDataJSON()).toEqual({
    orderStatus: "PAYMENT_PENDING",
    expectedUpdatedAt: updatedAt,
    extraPrice: 8000,
    extraPriceReason: "꽃 추가",
  });
  await expect(page.getByText("예약을 확인했어요. 이제 손님 입금을 기다려요")).toBeVisible();
  // 상세에 더한 금액과 내용, 바뀐 총 금액이 남는다
  await expect(page.getByText("꽃 추가", { exact: true })).toBeVisible();
  await expect(page.getByText(won(totalPrice + 8000), { exact: true })).toBeVisible();
  // 예약 확인 칸이 비어 사라진다
  await expect(page.locator("#group-confirm")).toHaveCount(0);
});

test("주문: 목록 줄에서 바로 예약 확정", async () => {
  await openMenu("주문");
  await expect(page).toHaveURL(new RegExp(`/stores/${storeId}/orders$`));
  const depositRow = page.locator('section[aria-labelledby="group-deposit"] [role="row"]').first();
  await expect(depositRow).toBeVisible();
  await depositRow.getByRole("button", { name: "예약 확정" }).click();
  const dialog = page.getByRole("dialog", { name: "예약을 확정할까요?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "예약 확정" }).click();
  await expect(page.getByText("예약을 확정했어요")).toBeVisible();
  await expect(page.locator("#group-deposit")).toHaveCount(0);
});

type OrderRow = { id: string; orderNumber: string; orderStatus: string; pickupDate: string };
const ordersNow = async () =>
  (await api<{ data: OrderRow[] }>(`/orders?page=1&limit=50&sortBy=LATEST&storeId=${storeId}`))
    .data;

/** 주문 메뉴를 열고 찾기 칸이 빈 것을 본 뒤 돌려준다 — 주소의 옛 검색어(q)가 칸에 다시 들어오기 전에 치면 지워진다 */
async function openOrderSearch() {
  await openMenu("주문");
  await expect(page).toHaveURL(new RegExp(`/stores/${storeId}/orders$`));
  const search = page.getByRole("searchbox", { name: "주문 찾기" });
  await expect(search).toHaveValue("");
  return search;
}

/** 주문번호로 찾아 오른쪽 칸에 상세를 연다 */
async function openOrderDetail(orderNumber: string) {
  const search = await openOrderSearch();
  await search.fill(orderNumber);
  // 찾은 결과(한 줄)가 뜬 뒤에 누른다 — 바로 누르면 찾기 전 목록의 첫 줄을 연다
  await expect(page.getByRole("heading", { name: `'${orderNumber}' 검색 결과` })).toBeVisible();
  await expect(page.locator('[role="row"] a')).toHaveCount(1);
  await page.locator('[role="row"] a').first().click();
  await expect(page.getByRole("heading", { name: "주문 상세" })).toBeVisible();
}

/** 상세 아래 버튼으로 처리하고(없으면 "다른 처리" 창에서) 확인 창을 연다 */
async function startAction(button: string, dialogTitle: string) {
  const direct = page.getByRole("button", { name: button, exact: true });
  // 상세 아래 버튼이 그려진 뒤에 고른다 — 그리기 전에 세면 없는 줄 알고 "다른 처리"를 찾다 멈춘다(CI에서 느릴 때)
  await expect(direct.or(page.getByRole("button", { name: "다른 처리" })).first()).toBeVisible();
  if (await direct.count()) await direct.last().click();
  else {
    await page.getByRole("button", { name: "다른 처리" }).last().click();
    await page
      .getByRole("dialog", { name: "다른 처리" })
      .getByRole("button", { name: button })
      .click();
  }
  const dialog = page.getByRole("dialog", { name: dialogTitle });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("주문: 입금대기 예약 취소(사유 고르기)", async () => {
  const target = (await ordersNow()).find((o) => o.orderStatus === "PAYMENT_PENDING")!;
  await openOrderDetail(target.orderNumber);
  const dialog = await startAction("예약 취소", "예약을 취소할까요?");
  await dialog.getByText("재료 소진").click();
  await dialog.getByRole("button", { name: "예약 취소" }).click();
  await expect(dialog).toHaveCount(0);
  // 서버에 다시 묻지 않고(같은 경로 1분 100번 한도) 처리한 뒤 띠로 확인한다
  await expect(page.getByText("예약을 취소했어요").first()).toBeVisible();
});

test("주문: 픽업대기 노쇼 처리(사유 적기)", async () => {
  const target = (await ordersNow()).find((o) => o.orderStatus === "PICKUP_PENDING")!;
  await openOrderDetail(target.orderNumber);
  const dialog = await startAction("노쇼 처리", "노쇼로 처리할까요?");
  await dialog.getByRole("textbox").first().fill("픽업 시간에 오지 않았어요");
  await dialog.getByRole("button", { name: "노쇼 처리" }).click();
  await expect(dialog).toHaveCount(0);
  // 서버에 다시 묻지 않고(같은 경로 1분 100번 한도) 처리한 뒤 띠로 확인한다
  await expect(page.getByText("노쇼로 바꿨어요").first()).toBeVisible();
});

test("주문: 환불대기 취소환불 완료", async () => {
  const target = (await ordersNow()).find((o) => o.orderStatus === "CANCEL_REFUND_PENDING")!;
  await openOrderDetail(target.orderNumber);
  const dialog = await startAction("취소환불 완료", "환불을 마쳤나요?");
  // 손님이 요청한 환불: 예약할 때 동의한 규정과 며칠 전에 취소했는지를 같이 본다(2027-01-02)
  await expect(dialog.getByText("손님이 동의한 환불 규정")).toBeVisible();
  await expect(dialog.getByText(/^픽업 (\d+일 전|당일)에 취소했어요$/)).toBeVisible();
  await expect(dialog.getByText(/전액 환불/)).toBeVisible();
  await expect(dialog.getByText(/결제 금액 [\d,]+원/)).toBeVisible();
  await dialog.getByRole("button", { name: "취소환불 완료" }).click();
  await expect(dialog).toHaveCount(0);
  // 서버에 다시 묻지 않고(같은 경로 1분 100번 한도) 처리한 뒤 띠로 확인한다
  await expect(page.getByText("취소환불 완료로 바꿨어요").first()).toBeVisible();
});

test("주문: 찾기 칸에 치면 바로 찾는다", async () => {
  const search = await openOrderSearch();
  await search.fill("딸기");
  await expect(page.getByRole("heading", { name: /'딸기' 검색 결과/ })).toBeVisible();
  await expect(page.locator('[role="row"] a').first()).toBeVisible();
  await expect(page).toHaveURL(/q=/);
  await search.fill("");
  await expect(page.getByRole("heading", { name: /검색 결과/ })).toHaveCount(0);
});

test("주문: 엑셀 내려받기(휴대폰 번호 없이)", async () => {
  await openMenu("주문");
  await page.getByRole("button", { name: "엑셀 내려받기" }).click();
  const dialog = page.getByRole("dialog", { name: "엑셀 내려받기" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "최근 3개월" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "내려받기" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^주문_.+_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.csv$/,
  );
  const text = fs.readFileSync((await download.path())!, "utf8");
  // 엑셀이 한글을 알아보는 표시(BOM)와 머리줄, 내용 줄
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text).toContain("받은 곳,주문번호,주문받은 날,픽업 날,픽업 시각,상태,상품");
  expect(text.split("\r\n").filter(Boolean).length).toBeGreaterThan(1);
  expect(text).not.toMatch(/01[016789]-?\d{3,4}-?\d{4}/);
  await expect(dialog).toHaveCount(0);
});

test("캘린더: 픽업 있는 날의 주문서 묶음 인쇄(새 탭)", async () => {
  const list = await api<{ data: { pickupDate: string; orderStatus: string }[] }>(
    `/orders?page=1&limit=50&sortBy=LATEST&storeId=${storeId}`,
  );
  const live = list.data.find((o) => !o.orderStatus.startsWith("CANCEL"));
  expect(live).toBeTruthy();
  const date = kstKey(live!.pickupDate);

  // 홈을 거쳐 열어 이번 달 달력부터
  await openMenu("홈");
  await openMenu("캘린더");
  await expect(pageTitle("캘린더")).toBeVisible();
  const diff = monthDiff(kstKey(new Date()), date);
  for (let i = 0; i < Math.abs(diff); i += 1) {
    await page.getByRole("button", { name: diff > 0 ? "다음 달" : "지난달" }).click();
  }
  await dayButton(page.getByRole("group", { name: /달력$/ }), date).click();
  const [sheet] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", { name: "이날 주문서 인쇄" }).click(),
  ]);
  await expect(sheet).toHaveURL(new RegExp(`/stores/${storeId}/print/orders\\?date=${date}`));
  await expect(sheet.getByRole("heading", { name: /주문서/ }).first()).toBeVisible();
  await expect(sheet.locator("article").first()).toBeVisible();
  await expect(sheet.getByRole("button", { name: "인쇄하기" })).toBeEnabled();
  // 종이에는 휴대폰 번호 전체가 찍히지 않고, 왼쪽 메뉴도 찍히지 않는다
  await expect(sheet.locator("article").first()).not.toContainText(/010-\d{4}-\d{4}/);
  await sheet.emulateMedia({ media: "print" });
  await expect(sheet.getByRole("navigation", { name: "스토어 메뉴" })).toBeHidden();
  await expect(sheet.getByRole("button", { name: "인쇄하기" })).toBeHidden();
  await sheet.close();
});

test("상품: 표에서 판매 스위치를 바꾸고 되돌리기", async () => {
  await openMenu("상품");
  await expect(pageTitle("상품")).toBeVisible();
  const sw = page.getByRole("switch", { name: / 판매$/ }).first();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "되돌리기" }).click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
});

test("상품 등록: 오른쪽 손님 화면 미리보기가 입력대로 바뀐다", async () => {
  await openMenu("상품");
  await page.getByRole("button", { name: "상품 등록" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/stores/${storeId}/products/create`));
  const preview = page.getByRole("complementary", { name: "손님 화면 미리보기" });
  await expect(preview).toBeVisible();
  await page.getByPlaceholder("예: 무화과 생크림 케이크").fill("테스트 딸기 케이크");
  await expect(preview).toContainText("테스트 딸기 케이크");
  // 저장 버튼 줄은 왼쪽 메뉴를 피해 본문 안에 있다
  const box = (await page.getByRole("button", { name: "등록하기" }).boundingBox())!;
  expect(box.x).toBeGreaterThan(240);
  await expectNoSideScroll(page);
});

// 12-23 검토: 칸이 비는 순간 할인이 꺼진 것으로 보고 정가까지 새 판매가로 바뀌었다 — 저장하면 손님 화면의 할인이 사라진다
test("상품 등록: 할인 중에 판매가를 지우고 다시 쳐도 정가가 남는다", async () => {
  await openMenu("상품");
  await page.getByRole("button", { name: "상품 등록" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/stores/${storeId}/products/create`));
  const sale = page.getByLabel("판매가(원)");
  await sale.fill("40000");
  await page.getByRole("switch", { name: "할인해서 팔기" }).click();
  const original = page.getByLabel("할인 전 가격(원)");
  await original.fill("50000");
  await sale.press("ControlOrMeta+a");
  await sale.press("Backspace");
  await expect(original).toHaveValue("50,000");
  await sale.pressSequentially("38000");
  await expect(sale).toHaveValue("38,000");
  await expect(original).toHaveValue("50,000");
});

// 12-23 검토: 고친 칸만 보내게 바꾸면서, 편집기가 넣은 글을 정리해 알리는 것을 "서버 값"으로 잘못 알아 AI 초안만 저장되지
// 않을 뻔했다(저장은 성공으로 끝나고 설명만 옛것). 줄바꿈이 있는 초안이라야 드러난다
test("상품 수정: AI 초안을 넣고 저장하면 설명까지 저장된다", async () => {
  const { data } = await api<{ data: { id: string; name: string }[] }>(
    `/products?storeId=${storeId}&page=1&limit=1&sortBy=latest`,
  );
  const product = data[0];
  const line = `초안 확인 ${Date.now()}`;
  // 예시 상품은 사진이 없어 저장이 막힌다 — 받는 값에만 사진을 넣는다(고치지 않은 칸이라 보내지 않는다)
  await context.route(`**/v1/seller/products/${product.id}`, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const res = await route.fetch();
    const body = await res.json();
    body.data.images = ["http://localhost:3002/favicon.svg"];
    await route.fulfill({ response: res, json: body });
  });
  // AI는 부르지 않는다(시험 서버에 키가 없음)
  await context.route("**/description-draft", (route) =>
    route.fulfill({
      status: 201,
      headers: {
        "access-control-allow-origin": "http://localhost:3002",
        "access-control-allow-credentials": "true",
        "access-control-allow-headers": "authorization, content-type",
      },
      json: {
        success: true,
        data: {
          paragraphs: [`${line}\n둘째 줄  "따옴표"`, "셋째 줄"],
          questions: [],
          model: "시험",
        },
      },
    }),
  );
  await openMenu("상품");
  await expect(pageTitle("상품")).toBeVisible();
  await page
    .getByRole("link", { name: new RegExp(product.name) })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/products/${product.id}`));
  await page.getByRole("button", { name: "AI로 쓰기" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").first().fill("부드러운 케이크");
  await dialog.getByRole("button", { name: "초안 만들기" }).click();
  await dialog.getByRole("button", { name: "이 초안으로 바꾸기" }).click();
  const saved = page.waitForResponse(
    (r) => r.url().endsWith(`/products/${product.id}`) && r.request().method() === "PUT",
  );
  await page.getByRole("button", { name: "저장하기" }).click();
  expect((await saved).ok()).toBeTruthy();
  const after = await api<{ detailDescription: string }>(`/products/${product.id}`);
  expect(after.detailDescription).toContain(line);
  await context.unroute(`**/v1/seller/products/${product.id}`);
  await context.unroute("**/description-draft");
});

test("상품 등록: 스크롤한 채 창을 열어도 왼쪽 메뉴·미리보기·스크롤 자리가 그대로", async () => {
  // 2026-11-24: 창이 body에 overflow:hidden을 걸어(html·body는 overflow-x: clip) body가 스크롤 상자가 되고,
  // sticky 왼쪽 메뉴·손님 화면 미리보기가 스크롤한 만큼 위로 튀었다 → html을 잠근다(usePageScrollLock)
  await openMenu("상품");
  await page.getByRole("button", { name: "상품 등록" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/stores/${storeId}/products/create`));
  await expect(page.getByRole("button", { name: "사이즈", exact: true }).first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 360));
  const top = (name: string) =>
    page
      .getByRole(name === "menu" ? "navigation" : "complementary", {
        name: name === "menu" ? "스토어 메뉴" : "손님 화면 미리보기",
      })
      .evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const before = {
    y: await page.evaluate(() => window.scrollY),
    menu: await top("menu"),
    preview: await top("preview"),
  };
  expect(before.y).toBeGreaterThan(100);
  // 사이즈 고르기(SheetSelect, aria-label "사이즈") — "사이즈 추가"와 구분
  const size = page.getByRole("button", { name: "사이즈", exact: true }).first();
  const sb = (await size.boundingBox())!;
  await page.mouse.click(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(before.y);
  expect(await top("menu")).toBe(before.menu);
  expect(await top("preview")).toBe(before.preview);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  expect(await page.evaluate(() => window.scrollY)).toBe(before.y);
});

test("주문 적기: 홈에서 적고(시각은 가운데 창) → 홈 주간 보기에서 열어 고치고 → 지우기", async () => {
  await openMenu("홈");
  await page.getByRole("button", { name: "주문 적기" }).click();
  await expect(page).toHaveURL(new RegExp(`/stores/${storeId}/manual-orders/new`));
  await expect(page.getByRole("heading", { name: "주문 적기" })).toBeVisible();
  await expect(menu()).toBeVisible();
  const box = (await page.getByRole("button", { name: "등록하기" }).boundingBox())!;
  expect(box.x).toBeGreaterThan(240);
  await expectNoSideScroll(page);

  // 실행마다 다른 이름: 앞 실행이 중간에 멈춰 남긴 주문(테스트 DB에 남는다)과 섞이지 않게
  const cake = `PC 테스트 생크림 케이크 ${Date.now() % 100000}`;
  await page.getByPlaceholder("예: 2호 초코 리스").fill(cake);
  await page.getByPlaceholder("예: 45,000").fill("45000");
  // 시간 칸(버튼 안 "미정") → 시각 창(PC는 가운데 창) → 14:00
  await page.locator('button:has-text("미정")').first().click();
  const time = page.getByRole("dialog").last();
  await time.getByRole("radio", { name: "14:00" }).click();
  await expect(page.locator('button:has-text("14:00")').first()).toBeVisible();
  await page.getByRole("button", { name: "등록하기" }).click();
  await expect(page).toHaveURL(new RegExp(`/stores/${storeId}$`));

  await page
    .getByRole("link", { name: new RegExp(cake) })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "직접 적은 주문" })).toBeVisible();
  await page.getByRole("button", { name: "고치기" }).click();
  await expect(page.getByRole("heading", { name: "주문 고치기" })).toBeVisible();
  await page.getByPlaceholder("예: 45,000").fill("52000");
  await page.getByRole("button", { name: "저장하기" }).click();
  await expect(page.getByRole("heading", { name: "직접 적은 주문" })).toBeVisible();
  await expect(page.getByText("52,000원").first()).toBeVisible();

  await page.getByRole("button", { name: "지우기" }).first().click();
  const confirm = page.getByRole("dialog", { name: "이 주문을 지울까요?" });
  await confirm.getByRole("button", { name: "지우기" }).click();
  // 지우면 들어온 화면(여기서는 홈)으로 돌아간다
  await expect(page).not.toHaveURL(/\/manual-orders\//);
  await expect(page.getByText(cake)).toHaveCount(0);
});

test("캘린더: 그날만 휴무로 바꾸고 평소대로 되돌리기", async () => {
  await openMenu("홈");
  await openMenu("캘린더");
  const day = dayInMonthsFromToday(1, 15);
  await page.getByRole("button", { name: "다음 달" }).click();
  await dayButton(page.getByRole("group", { name: /달력$/ }), day).click();
  await page.getByRole("button", { name: "영업 바꾸기" }).click();
  const dialog = page.getByRole("dialog", { name: "영업 바꾸기" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "휴무" }).click();
  await dialog.getByRole("button", { name: "저장하기" }).click();
  await expect(page.getByText("영업시간을 저장했어요")).toBeVisible();
  await expect(page.getByText("휴무 · 이날만 바꿈")).toBeVisible();
  await expect(dayButton(page.getByRole("group", { name: /달력$/ }), day)).toHaveAccessibleName(
    /휴무/,
  );

  await page.getByRole("button", { name: "영업 바꾸기" }).click();
  await dialog.getByRole("button", { name: "평소대로" }).click();
  await dialog.getByRole("button", { name: "저장하기" }).click();
  await expect(page.getByText("휴무 · 이날만 바꿈")).toHaveCount(0);
});

test("캘린더: 여러 날을 한 번에 휴무로 바꾸고 되돌리기", async () => {
  await openMenu("홈");
  await openMenu("캘린더");
  const grid = page.getByRole("group", { name: /달력$/ });
  const days = [20, 21, 22].map((day) => dayInMonthsFromToday(1, day));
  await page.getByRole("button", { name: "다음 달" }).click();

  const changeDays = async (mode: "휴무" | "평소대로") => {
    await dayButton(grid, days[0]).click();
    await page.getByRole("button", { name: "영업 바꾸기" }).click();
    const dialog = page.getByRole("dialog", { name: "영업 바꾸기" });
    // 고른 날 하루로 시작하고, 날짜 칸에서 끝나는 날만 누르면 기간이 된다
    await dialog.getByRole("button", { name: /하루$/ }).click();
    const dates = page.getByRole("dialog", { name: "날짜 고르기" });
    await dayButton(dates, days[2]).click();
    await dates.getByRole("button", { name: "이 기간으로" }).click();
    await expect(dialog.getByRole("button", { name: / ~ / })).toBeVisible();
    await dialog.getByRole("button", { name: mode }).click();
    await dialog.getByRole("button", { name: "저장하기" }).click();
    await expect(dialog).toHaveCount(0);
  };

  await changeDays("휴무");
  for (const day of days) await expect(dayButton(grid, day)).toHaveAccessibleName(/휴무/);
  await changeDays("평소대로");
  for (const day of days) await expect(dayButton(grid, day)).not.toHaveAccessibleName(/휴무/);
});

test("채팅: 방을 누르면 오른쪽에 대화", async () => {
  await openMenu("채팅");
  await expect(pageTitle("채팅")).toBeVisible();
  await page.getByRole("tab", { name: /전체/ }).click();
  await page.locator('a[href*="/chats/"]').first().click();
  await expect(page).toHaveURL(new RegExp(`/stores/${storeId}/chats/[^/]+$`));
  // 목록은 옆에 남고(두 칸), 대화 칸에 방 제목과 보내기 칸
  await expect(page.locator('a[href*="/chats/"][aria-current="true"]')).toBeVisible();
  await expect(
    page.locator("main h1, header h1").filter({ hasText: /손님/ }).first(),
  ).toBeVisible();
  const box = page.getByRole("textbox").last();
  await expect(box).toBeVisible();
  // 대화 칸에서 보내기(Enter)
  const text = `PC에서 보낸 확인 ${Date.now() % 100000}`;
  await box.fill(text);
  await box.press("Enter");
  // 가게마다 처음 보낼 때 한 번 "채팅 이용 규칙"에 동의한다
  const rules = page.getByRole("dialog", { name: "채팅 이용 규칙" });
  if (await rules.isVisible().catch(() => false)) {
    await rules.getByRole("button", { name: "동의하고 보내기" }).click();
  }
  await expect(rules).toHaveCount(0);
  await expect(box).toHaveValue("");
  await expect(page.getByText(text).first()).toBeVisible();
});

test("알림 설정: 설정 → 알림 설정에 PC에만 있는 '이 컴퓨터' 묶음", async () => {
  await page.getByRole("link", { name: "설정", exact: true }).click();
  await page.getByRole("link", { name: /^알림 설정/ }).click();
  await expect(page).toHaveURL(/\/notifications\/settings$/);
  await expect(page.getByRole("heading", { name: "이 컴퓨터" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "주문 알림 소리" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "브라우저 알림" })).toBeVisible();
});

test("아래 창은 PC에서 화면 가운데 창으로 열리고 Esc로 닫힌다", async () => {
  await openMenu("상품");
  await page.getByRole("button", { name: "정렬·거르기" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const box = await settledBox(dialog);
  const vh = page.viewportSize()!.height;
  // 아래에 붙지 않고 가운데(위아래 여백), 폭은 480 이하
  expect(box.y).toBeGreaterThan(16);
  expect(vh - (box.y + box.height)).toBeGreaterThan(16);
  expect(box.width).toBeLessThanOrEqual(480);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

// 통계(기획 I-119): 홈 숫자 칸에서 그 기간의 손님 탭으로, 기간은 주문 탭에도 이어진다
test("통계: 홈에서 이번 주 손님 통계로, 기간은 두 탭이 함께 쓴다", async () => {
  await openMenu("홈");
  const tile = page.getByRole("link", { name: /이번 주 방문한 손님/ });
  const visitors = (await tile.innerText()).match(/[\d,]+명/)![0];
  await tile.click();
  await expect(page).toHaveURL(/tab=visitors&range=week$/);
  const tab = (name: string) => page.getByRole("tab", { name, exact: true });
  await expect(tab("손님")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "이번 주", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // 홈과 통계가 같은 수를 보인다
  await expect(page.getByText(visitors, { exact: true }).first()).toBeVisible();
  for (const title of ["예약까지", "많이 본 상품", "어디서 왔는지"]) {
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  }

  await tab("주문").click();
  await expect(page).toHaveURL(/tab=orders/);
  await expect(page).toHaveURL(/range=week/);
  await expect(page.getByRole("heading", { name: "많이 고른 크기·맛" })).toBeVisible();
  await page.getByRole("button", { name: /^취소한 이유/ }).click();
  await expect(page.getByText("예약 확인 안 됨", { exact: true })).toBeVisible();
  await expectNoSideScroll(page);
});

test("왼쪽 메뉴로 모든 화면이 열리고 가로로 넘치지 않는다", async () => {
  const cases: [string, RegExp][] = [
    ["홈", new RegExp(`/stores/${storeId}$`)],
    ["주문", /\/orders$/],
    ["캘린더", /\/calendar$/],
    ["상품", /\/products$/],
    ["채팅", /\/chats$/],
    ["통계", /\/statistics\/orders$/],
    ["스토어", /\/menu$/],
  ];
  for (const [name, url] of cases) {
    await openMenu(name);
    await expect(page).toHaveURL(url);
    await expect(menu().getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expectNoSideScroll(page);
  }
  await page.getByRole("link", { name: "설정", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole("link", { name: /^알림/ }).first().click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expectNoSideScroll(page);
});
