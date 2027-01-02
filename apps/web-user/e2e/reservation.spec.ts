import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

import { findFixtureProductId, pickTomorrow } from "./helpers/fixture-product";
import { reviewLogin } from "./helpers/review-login";

/**
 * 목록은 앞 칸을 고르면 자동으로 열리는
 * UX가 있어(ReservationOptionsView의 openSignal 이펙트) 이미 열려 있을 수도, 아닐 수도 있다.
 * 열려 있지 않을 때만 트리거를 클릭해 두 경우 모두 안전하게 처리한다.
 */
async function selectDropdownOption(sheet: Locator, triggerLabel: string, optionText: string) {
  const option = sheet.getByRole("listitem").filter({ hasText: optionText });
  // 자동으로 열리는 경우 렌더링이 이 시점보다 늦게 반영될 수 있어, 짧게 기다렸다가
  // 그래도 안 열려 있으면 직접 트리거를 클릭한다(이미 열려 있는데 또 클릭하면 토글되어 닫혀버림).
  const alreadyOpen = await option
    .waitFor({ state: "visible", timeout: 1000 })
    .then(() => true)
    .catch(() => false);
  if (!alreadyOpen) {
    await sheet.getByRole("button", { name: triggerLabel }).click();
  }
  await option.click();
}

/** 로그인하고 상품을 골라 예약 창의 예약 확인 단계까지 채운다. 돌려준 창의 "예약신청"만 누르면 된다 */
async function fillReservation(page: Page, request: APIRequestContext): Promise<Locator> {
  await reviewLogin(page);

  const productId = await findFixtureProductId(request);
  await page.goto(`/product/${productId}`);

  await page.getByRole("button", { name: "예약신청" }).click();

  // 열린 창(아래 창·확인 창은 role="dialog") 안에서만 찾으면
  // 상품 상세 페이지 하단에 그대로 남아있는 "예약신청" CTA와 헷갈리지 않는다.
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("상품 옵션 선택")).toBeVisible();

  // 픽업날짜: 캘린더로 진입해 "내일"을 명시적으로 선택
  // (당일 선택 시 심야 실행이면 남은 시간 슬롯이 없을 수 있음)
  await sheet.getByRole("button", { name: "픽업할 날짜와 시간을 선택해주세요" }).click();
  await expect(sheet.getByText("날짜 선택")).toBeVisible();
  await pickTomorrow(sheet);
  await sheet
    .getByRole("button", { name: /^(오전|오후) \d{1,2}:\d{2}$/ })
    .first()
    .click();
  // 고른 날과 시각은 색만이 아니라 눌린 상태로도 알린다(화면 읽기·화면을 대신 누르는 AI)
  await expect(sheet.getByRole("button", { pressed: true })).toHaveCount(2);
  await sheet.getByRole("button", { name: "선택완료" }).click();

  // 사이즈가 하나뿐이면(fixture-seed.script.ts의 "미니") 골라져 있고, 다음에 꼭 고를 맛 목록이 저절로 열린다
  await expect(sheet.getByRole("button", { name: "사이즈 선택" })).toContainText("30,000원");
  await expect(sheet.getByRole("listitem").filter({ hasText: "바닐라" })).toBeVisible();

  // 필수 추가 옵션(맛·레터링 문구)을 비운 채 넘어가면 막고 오류를 보여준다
  await sheet.getByRole("button", { name: "선택완료" }).click();
  await expect(sheet.getByText("필수 옵션이에요.").first()).toBeVisible();

  // 추가 옵션 (fixture-seed.script.ts의 CUSTOM_OPTIONS와 동일 라벨)
  await selectDropdownOption(sheet, "맛", "바닐라");
  await sheet.getByPlaceholder("케이크에 들어갈 문구를 적어주세요.").fill("생일 축하해");
  await selectDropdownOption(sheet, "초 추가", "큰초");

  await sheet.getByRole("button", { name: "선택완료" }).click();
  await expect(sheet.getByText("예약 확인")).toBeVisible();
  // 확인 화면에 추가 옵션과 옵션가가 그대로 보인다
  await expect(sheet.getByText("맛 : 바닐라 (+2,000원)")).toBeVisible();
  await expect(sheet.getByText("레터링 문구 : 생일 축하해")).toBeVisible();
  await expect(sheet.getByText("초 추가 : 큰초 (+1,000원)")).toBeVisible();

  // 심사용 계정 프로필의 전화번호(REVIEW_LOGIN_ACCOUNT_PHONE_MARKER)는 실제 휴대폰 형식이
  // 아니라서 prefill 여부와 무관하게 유효한 값으로 덮어써야 한다.
  await sheet.getByPlaceholder("예약자명을 입력해주세요.").fill("테스트예약자");
  // 같은 번호로는 하루 3건까지라(서버 ORDER_DAILY_LIMIT) 시험마다 다른 번호를 쓴다
  await sheet
    .getByPlaceholder("휴대폰 번호를 입력해주세요.")
    .fill(`010${String(Date.now()).slice(-8)}`);
  // 동의하지 않고 누르면 주문을 보내지 않고, 동의 칸으로 내려가 무엇이 빠졌는지 보인다
  await sheet.getByRole("button", { name: "예약신청" }).click();
  await expect(sheet.getByText("필수 항목에 모두 동의해주세요.")).toBeInViewport();
  // Checkbox의 실제 input은 sr-only(시각적으로 숨김)라 label 텍스트를 클릭해 토글한다
  await sheet.getByText("모두 동의해요", { exact: true }).click();
  return sheet;
}

test("예약(주문) 생성 골든패스", async ({ page, request }) => {
  // 옵션 입력 단계가 많고, dev 서버가 완료 페이지를 처음 컴파일하는 시간까지 포함돼 기본 30초를 넘길 수 있다
  test.setTimeout(60_000);
  const sheet = await fillReservation(page, request);
  await sheet.getByRole("button", { name: "예약신청" }).click();
  await page.waitForURL(/\/reservation\/complete\?orderId=.+/);
});

// 12-23 검토: 서버는 저장했는데 응답이 끊기면(10초 초과, 앱 전환) 손님은 "실패"를 보고 다시 누른다 — 전에는 예약이 두 건 생겼다
test("응답을 놓치고 다시 누르면 예약은 하나만 생긴다", async ({ page, request }) => {
  test.setTimeout(60_000);
  const sheet = await fillReservation(page, request);
  const orderIds: string[] = [];
  await page.route("**/v1/consumer/orders", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const res = await route.fetch();
    orderIds.push((await res.json()).data.id);
    // 첫 번은 서버에 저장된 뒤 응답만 잃는다
    if (orderIds.length === 1) return route.abort();
    await route.fulfill({ response: res });
  });
  const submit = sheet.getByRole("button", { name: "예약신청" });
  await submit.click();
  await page.getByRole("button", { name: "확인", exact: true }).click();
  await submit.click();
  await page.waitForURL(/\/reservation\/complete\?orderId=.+/);
  expect(orderIds).toHaveLength(2);
  expect(orderIds[1]).toBe(orderIds[0]);
});

// 12-23 검토: 해외 기기에서는 고른 시각이 그 나라 시각으로 들어가, 중국에서 오후 2시를 고르면 가게에는 오후 3시로 갔다
test.describe("한국 밖 기기", () => {
  test.use({ timezoneId: "Asia/Shanghai" });

  test("고른 픽업 시각이 한국 시각으로 들어가고 그대로 보인다", async ({ page, request }) => {
    test.setTimeout(60_000);
    const sheet = await fillReservation(page, request);
    // 고른 시각: "2026.12.24(목) · 오전 10:00"
    const picked = await sheet
      .getByText(/\) · (오전|오후) \d{1,2}:\d{2}$/)
      .first()
      .innerText();
    const [sent] = await Promise.all([
      page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/v1/consumer/orders")),
      sheet.getByRole("button", { name: "예약신청" }).click(),
    ]);
    const kst = new Date(new Date(sent.postDataJSON().pickupDate).getTime() + 9 * 3_600_000);
    const hour = kst.getUTCHours();
    expect(picked).toContain(`.${kst.getUTCDate()}(`);
    expect(picked).toContain(`${hour < 12 ? "오전" : "오후"} ${hour % 12 || 12}:`);

    await page.waitForURL(/\/reservation\/complete\?orderId=.+/);
    await expect(page.getByText(picked)).toBeVisible();
  });
});
