import { expect, type APIRequestContext, type Locator } from "@playwright/test";

const BACKEND_ORIGIN = "http://localhost:3000";
// picake-engineering-backend 레포 apps/backend/src/test/e2e/fixture-seed.script.ts가 만드는 상품명과 동일
const FIXTURE_PRODUCT_NAME = "[E2E] 테스트 케이크";

export async function findFixtureProductId(request: APIRequestContext) {
  const res = await request.get(`${BACKEND_ORIGIN}/v1/consumer/products`, {
    params: { sortBy: "popular", page: 1, limit: 20, search: FIXTURE_PRODUCT_NAME },
  });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  const product = body.data.data.find((p: { name: string }) => p.name === FIXTURE_PRODUCT_NAME);
  expect(product, "fixture-seed.script.ts를 먼저 실행해 시드 상품이 있어야 합니다").toBeTruthy();
  return product.id as string;
}

/** 예약 창의 달력에서 내일을 고른다(오늘은 늦은 밤이면 남은 시각이 없을 수 있다) */
export async function pickTomorrow(sheet: Locator) {
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  // 달의 마지막 날에 돌리면 내일은 다음 달이라 달력을 넘긴다(넘기지 않으면 이번 달 1일(지난 날)을 누르려다 멈춤)
  if (tomorrow.getMonth() !== today.getMonth()) {
    await sheet.getByRole("button", { name: "다음 달" }).click();
  }
  await sheet.getByRole("button", { name: String(tomorrow.getDate()), exact: true }).click();
}
