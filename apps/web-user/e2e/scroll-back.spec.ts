import { expect, test } from "@playwright/test";

/**
 * Next 16은 뒤로 가기(popstate)를 듣는 자리에서 돌아온 화면을 바로 다 그린다. 우리가 Next보다 먼저 듣지 않으면
 * 맨 위로 돌아간다(src/instrumentation-client.ts에서 먼저 불러 둔다, 12-31 Next 16 올리기)
 */
test("홈을 내려 디자인을 보고 뒤로 오면 보던 자리 그대로다", async ({ page }) => {
  await page.goto("/");
  const savedTop = () => page.evaluate(() => Number(sessionStorage.getItem("scroll-position:/")));
  // 화면이 준비되기 전에 굴린 것은 적지 않으므로 적힐 때까지
  await page.mouse.move(640, 400);
  await expect(async () => {
    await page.mouse.wheel(0, 200);
    await expect.poll(savedTop, { timeout: 1_000 }).toBeGreaterThan(0);
  }).toPass();

  await page.locator('a[href^="/design/"]').last().click();
  await page.waitForURL(/\/design\//);
  await expect(page.getByRole("button", { name: "이 디자인으로 견적 받기" })).toBeVisible();
  const before = Math.round(await savedTop());
  expect(before).toBeGreaterThan(300);

  await page.goBack();
  const box = page.locator("#root-scroll-container");
  await expect.poll(() => box.evaluate((e) => Math.round(e.scrollTop))).toBe(before);
});
