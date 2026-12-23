import { expect, test, type Locator, type Page } from "@playwright/test";

import { findFixtureProductId, pickTomorrow } from "./helpers/fixture-product";

/**
 * 마우스만 있는 PC에서 가로로 넘기는 줄(12-23 검토: 바깥 손님 열에 넷이 PC인데 스크롤바를 숨겨 둔 줄은
 * 끌기도 휠도 안 돼 끝까지 볼 수 없었고, 픽업 시각도 화면에 보이는 앞쪽만 골랐다)
 */
async function dragLeft(page: Page, row: Locator, distance: number) {
  await row.scrollIntoViewIfNeeded();
  const box = await row.boundingBox();
  if (!box) throw new Error("줄이 화면에 없음");
  const x = box.x + box.width - 60;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x - (distance * i) / 10, y);
  await page.mouse.up();
}
const scrollLeft = (row: Locator) => row.evaluate((e) => Math.round(e.scrollLeft));

test("PC 마우스: '비슷한 디자인' 줄을 끌어 넘기고, 짧게 누르면 그 디자인으로 간다", async ({
  page,
}) => {
  await page.goto("/design/christmas-forest-bears");
  const section = page.locator("section").filter({ hasText: "비슷한 디자인" });
  const row = section
    .locator("div")
    .filter({ has: page.locator("a") })
    .last();
  expect(await scrollLeft(row)).toBe(0);
  // 화면이 준비되기 전에 끈 것은 듣지 않으므로 될 때까지
  await expect(async () => {
    await dragLeft(page, row, 200);
    expect(await scrollLeft(row)).toBeGreaterThan(100);
  }).toPass({ timeout: 15_000 });
  // 끌고 놓은 자리의 카드로 넘어가지 않는다(넘어갔다면 잠깐 뒤 주소가 바뀐다)
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/christmas-forest-bears/);

  await section.locator("a").nth(3).click();
  await page.waitForURL(/\/design\/(?!christmas-forest-bears).+from=similar/);
});

test("PC 마우스: 예약 창에서 화면 밖 픽업 시각까지 끌어 고른다", async ({ page, request }) => {
  await page.goto(`/product/${await findFixtureProductId(request)}`);
  const sheet = page.getByRole("dialog");
  await expect(async () => {
    if (!(await sheet.isVisible())) {
      await page.getByRole("button", { name: "예약신청" }).click();
    }
    await expect(sheet).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await sheet.getByRole("button", { name: "픽업할 날짜와 시간을 선택해주세요" }).click();
  await pickTomorrow(sheet);

  const times = sheet.getByRole("button", { name: /^(오전|오후) \d{1,2}:\d{2}$/ });
  const last = times.last();
  await expect(last).not.toBeInViewport();
  const row = times.first().locator("xpath=ancestor::div[contains(@class,'overflow-x-auto')][1]");
  const atEnd = () => row.evaluate((e) => e.scrollLeft + e.clientWidth >= e.scrollWidth - 1);
  // 하루 종일 여는 가게(픽스처)는 시각이 48칸이다
  for (let i = 0; i < 30 && !(await atEnd()); i++) await dragLeft(page, row, 400);
  await expect(last).toBeInViewport({ ratio: 0.9 });
});
