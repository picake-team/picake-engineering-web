import { expect, test, type Page } from "@playwright/test";

/** 12-23 검토: "닫기"가 앞 검색어로 한 칸씩만 돌아가, 두 번 찾은 손님은 세 번 눌러야 나갔다 */
async function searchFor(page: Page, word: string) {
  const box = page.getByRole("combobox");
  // 화면이 준비되기 전에 친 글은 사라질 수 있어 주소가 바뀔 때까지
  await expect(async () => {
    await box.fill(word);
    await box.press("Enter");
    await expect(page).toHaveURL(new RegExp(`q=${encodeURIComponent(word)}`), { timeout: 2_000 });
  }).toPass();
}
const close = (page: Page) => page.getByRole("button", { name: "닫기", exact: true }).click();

test("여러 번 찾아도 닫기 한 번이면 검색을 열기 전 화면으로 나간다", async ({ page }) => {
  await page.goto("/mypage");
  await page.getByRole("link", { name: "홈" }).click();
  await expect(page).toHaveURL(/3001\/$/);
  await page.getByText("어떤 케이크를 찾으시나요?").first().click();
  await expect(page).toHaveURL(/\/search$/);

  await searchFor(page, "하트");
  await searchFor(page, "리본");

  // 뒤로는 그대로 앞 검색어로
  await page.goBack();
  await expect(page.getByRole("combobox")).toHaveValue("하트");
  await page.goForward();
  await expect(page.getByRole("combobox")).toHaveValue("리본");

  await close(page);
  await expect(page).toHaveURL(/3001\/$/);
});

test("새 탭에서 검색 결과로 바로 들어와 돌아갈 곳이 없으면 닫기는 홈으로", async ({ page }) => {
  await page.goto("/mypage");
  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    page.evaluate(() => void window.open("/search?q=%ED%95%98%ED%8A%B8", "_blank")),
  ]);
  await searchFor(tab, "리본");
  await close(tab);
  await expect(tab).toHaveURL(/3001\/$/);
});

test("결과에서 상품을 보고 돌아와도 닫기 한 번으로 나간다", async ({ page }) => {
  await page.goto("/mypage");
  await page.getByRole("link", { name: "홈" }).click();
  await page.getByText("어떤 케이크를 찾으시나요?").first().click();
  await searchFor(page, "하트");
  await searchFor(page, "테스트 케이크");
  await page.getByRole("button", { name: "상품", exact: true }).click();
  await page
    .getByRole("link", { name: /테스트 케이크/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/product\//);

  await page.goBack();
  await expect(page.getByRole("combobox")).toHaveValue("테스트 케이크");
  await close(page);
  await expect(page).toHaveURL(/3001\/$/);
});
