import { expect, test, type Page } from "@playwright/test";
import { hydrated } from "./helpers/hydrated";

/** 12-23 검토: "닫기"가 앞 검색어로 한 칸씩만 돌아가, 두 번 찾은 손님은 세 번 눌러야 나갔다 */
async function searchFor(page: Page, word: string) {
  const box = page.getByRole("combobox");
  await hydrated(box);
  // 화면이 다시 그려지며 친 글이 사라질 수 있어 주소가 바뀔 때까지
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

/** MY → 홈 → 검색 첫 화면(닫기로 나갈 곳은 홈) */
async function openSearchFromHome(page: Page) {
  await page.goto("/mypage");
  await page.getByRole("link", { name: "홈" }).click();
  await expect(page).toHaveURL(/3001\/$/);
  await page.getByText("어떤 케이크를 찾으시나요?").first().click();
  await expect(page).toHaveURL(/\/search$/);
}

// 12-24 독립 검토: 뒤로 온 칸을 새로 찾은 칸으로 세어, 닫기가 두 칸 더 나가거나 나가지 못했다
test("앞 검색어로 뒤로 간 다음 닫아도 검색을 열기 전 화면으로 나간다", async ({ page }) => {
  await openSearchFromHome(page);
  await searchFor(page, "하트");
  await searchFor(page, "리본");
  await page.goBack();
  await expect(page.getByRole("combobox")).toHaveValue("하트");
  await close(page);
  await expect(page).toHaveURL(/3001\/$/);
});

test("뒤로 간 다음 새로 찾고, 같은 말을 다시 찾아도 닫기 한 번으로 나간다", async ({ page }) => {
  await openSearchFromHome(page);
  await searchFor(page, "하트");
  await searchFor(page, "리본");
  await page.goBack();
  await expect(page.getByRole("combobox")).toHaveValue("하트");
  await searchFor(page, "딸기");
  await searchFor(page, "딸기");
  await close(page);
  await expect(page).toHaveURL(/3001\/$/);
});

test("새 탭 검색에서 다른 화면을 보고 돌아와도 닫기는 홈으로", async ({ page }) => {
  await page.goto("/mypage");
  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    page.evaluate(() => void window.open("/search?q=%ED%95%98%ED%8A%B8", "_blank")),
  ]);
  await searchFor(tab, "테스트 케이크");
  await tab.getByRole("button", { name: "상품", exact: true }).click();
  await tab
    .getByRole("link", { name: /테스트 케이크/ })
    .first()
    .click();
  await expect(tab).toHaveURL(/\/product\//);
  await tab.goBack();
  await expect(tab.getByRole("combobox")).toHaveValue("테스트 케이크");
  await close(tab);
  await expect(tab).toHaveURL(/3001\/$/);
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

// 12-24 독립 검토: 새로고침하면 Next가 돌아온 칸을 새로 만들어 세어 둔 값이 사라졌다
test("상품 화면을 새로고침하고 돌아와도 닫기 한 번으로 나간다", async ({ page }) => {
  await openSearchFromHome(page);
  await searchFor(page, "하트");
  await searchFor(page, "테스트 케이크");
  await page.getByRole("button", { name: "상품", exact: true }).click();
  await page
    .getByRole("link", { name: /테스트 케이크/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/product\//);
  await page.reload();
  await hydrated(page.getByRole("button", { name: "예약신청" }));
  await page.goBack();
  await expect(page.getByRole("combobox")).toHaveValue("테스트 케이크");
  await close(page);
  await expect(page).toHaveURL(/3001\/$/);
});

// 12-24 독립 검토: 앞 이동이 끝나기 전에 앞 검색어로 되돌리면 무시되고 늦게 온 화면이 덮었다
test("느린 망에서 찾다가 바로 앞 검색어로 되돌려도 마지막에 찾은 말이 남는다", async ({ page }) => {
  await openSearchFromHome(page);
  await searchFor(page, "하트");
  await page.route(/\/search\?.*_rsc=/, async (route) => {
    await new Promise((ok) => setTimeout(ok, 1_000));
    await route.continue();
  });
  const box = page.getByRole("combobox");
  await box.fill("딸기");
  await box.press("Enter");
  await box.fill("하트");
  await box.press("Enter");
  await page.waitForTimeout(3_000);
  await expect(box).toHaveValue("하트");
  await expect(page).toHaveURL(new RegExp(`q=${encodeURIComponent("하트")}`));
});
