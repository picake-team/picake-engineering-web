import { expect, test, type Page } from "@playwright/test";
import { reviewLogin } from "./helpers/review-login";

/**
 * 견적 요청서에서 뒤로 단추. 전에는 화면째 나가 쓰던 요청서를 두고 떠났다(2026-12-17·12-23 바깥 손님).
 * 뒤로는 열린 창 → 앞 단계 → 들어온 화면 순서로 가고, 머리글 화살표와 같은 곳으로 간다.
 */
const DRAFT_KEY = "picake:quoteDraft";
/** 개발 서버는 처음 여는 화면을 그때 만든다(CI에서 5초를 넘긴 적이 있음) */
const FIRST_OPEN = { timeout: 20_000 };
test.describe.configure({ timeout: 60_000 });
const HOME = /\/\/[^/]+\/$/;

const kstDate = (daysLater: number) =>
  new Date(Date.now() + daysLater * 86_400_000 + 9 * 3_600_000).toISOString().slice(0, 10);

/** 여섯 단계를 모두 채운 요청서(`step`에서 연다) */
async function fillDraft(page: Page, step: number) {
  await page.addInitScript(
    ([key, at, pickupDate]) => {
      if (sessionStorage.getItem("e2e-filled")) return;
      sessionStorage.setItem("e2e-filled", "1");
      const draft = {
        entry: "HOME",
        pickupDate,
        hourFrom: null,
        hourTo: null,
        onlyDesignatedStores: false,
        area: {
          name: "연남동",
          fullName: "서울 마포구 연남동",
          sido: "서울",
          latitude: 37.56,
          longitude: 126.92,
        },
        distance: 5,
        stores: [],
        photos: [],
        description: "하트 모양에 이름을 써 주세요",
        requestNote: "",
        size: "NO1",
        productSizeId: null,
        sizeText: null,
        budgetMin: 30_000,
        budgetMax: 50_000,
      };
      localStorage.setItem(
        key as string,
        JSON.stringify({
          state: { step: at, started: true, touchedAt: Date.now(), draft },
          version: 2,
        }),
      );
    },
    [DRAFT_KEY, step, kstDate(7)] as const,
  );
}

const atStep = (page: Page, n: number) =>
  expect(page.locator("header").getByText(`${n}/6`, { exact: true })).toBeVisible();
const next = (page: Page) => page.getByRole("button", { name: "다음", exact: true }).click();
const arrow = (page: Page) => page.getByRole("button", { name: "이전 단계" }).click();

/** 홈의 "쓰던 견적 요청서" 칸. 기기에 있는 것이라 React가 붙은 뒤에 나타난다 */
const resumeCard = (page: Page) => page.getByRole("link", { name: /쓰던 견적 요청서/ });

/** 홈의 "이어 쓰기" → 쓰던 단계(같은 문서 안에서 옮겨 와 뒤로 갈 곳이 있게) */
async function openFromHome(page: Page) {
  if (!HOME.test(page.url())) await page.goto("/");
  await resumeCard(page).click();
  await expect(page).toHaveURL(/\/quote\/new/, FIRST_OPEN);
}

/** 홈의 디자인 카드로 들어오면 쓰던 요청서가 있다고 먼저 묻는다 */
async function openFromDesign(page: Page) {
  await page.goto("/");
  // 화면이 준비된 뒤에 누른다(이어 쓰기 칸은 React가 붙은 뒤에 나타나고, 그때 아래 카드들이 밀린다)
  await expect(resumeCard(page)).toBeVisible();
  await page.locator('a[href^="/quote/new?"]').first().click();
  await expect(page).toHaveURL(/\/quote\/new/, FIRST_OPEN);
  const ask = page.getByRole("dialog", { name: "쓰던 요청서가 있어요" });
  await ask.getByRole("button", { name: "이어 쓰기" }).click();
  await expect(ask).toBeHidden();
}

test("뒤로 단추는 앞 단계로 가고, 첫 단계에서 들어온 화면으로 나간다", async ({ page }) => {
  await fillDraft(page, 1);
  await openFromDesign(page);
  await atStep(page, 1);
  for (const n of [2, 3, 4]) {
    await next(page);
    await atStep(page, n);
  }

  await page.goBack();
  await atStep(page, 3);
  // 화살표도 같은 칸을 되돌아간다
  await arrow(page);
  await atStep(page, 2);
  await page.goBack();
  await atStep(page, 1);
  await page.goBack();
  await expect(page).toHaveURL(HOME);

  // 앞으로 가면 쓰던 그대로
  await page.goForward();
  await atStep(page, 1);
  await page.goForward();
  await atStep(page, 2);
});

test("확인 단계에서 고치러 갔다 와도 뒤로가 엉키지 않는다", async ({ page }) => {
  await fillDraft(page, 1);
  await openFromHome(page);
  for (const n of [2, 3, 4, 5, 6]) {
    await next(page);
    await atStep(page, n);
  }
  // 받을 동네(2단계)로
  await page.getByRole("button", { name: "고치기" }).nth(1).click();
  await atStep(page, 2);
  await next(page);
  await atStep(page, 3);
  await page.goBack();
  await atStep(page, 2);
  await page.goBack();
  await atStep(page, 1);
  await page.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(page).toHaveURL(HOME);
});

test("창이 열려 있으면 뒤로 단추는 창만 닫는다", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "크롬 계열만(useEscapeKey)");
  await fillDraft(page, 1);
  await openFromHome(page);
  await next(page);
  await next(page);
  await atStep(page, 3);
  await page.getByRole("button", { name: "가게 이름으로 찾기" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();

  // 붙잡힌 뒤로는 화면이 바뀌지 않아 goBack이 기다리다 끝난다
  await page.goBack({ timeout: 1_500 }).catch(() => undefined);
  await expect(sheet).toBeHidden();
  await atStep(page, 3);

  await page.goBack();
  await atStep(page, 2);
});

test("이어 쓰기로 가운데 단계부터 열어도 화살표는 앞 단계로 간다", async ({ page }) => {
  await fillDraft(page, 4);
  await openFromHome(page);
  await atStep(page, 4);
  await next(page);
  await atStep(page, 5);
  await arrow(page);
  await atStep(page, 4);
  await arrow(page);
  await atStep(page, 3);
  await page.goBack();
  await expect(page).toHaveURL(HOME);
});

test("보낸 뒤 뒤로 가면 빈 요청서가 아니라 들어온 화면이 나온다", async ({ page }) => {
  await fillDraft(page, 1);
  await reviewLogin(page);
  await openFromHome(page);
  for (const n of [2, 3, 4, 5, 6]) {
    await next(page);
    await atStep(page, n);
  }
  await page.getByRole("button", { name: "견적 요청 보내기" }).click();
  await expect(page).toHaveURL(/\/quote\/sent/, FIRST_OPEN);
  await page.goBack();
  await expect(page).toHaveURL(HOME);
});

test("새 탭에서 바로 연 요청서는 닫으면 홈으로 간다", async ({ page }) => {
  await fillDraft(page, 1);
  await page.goto("/mypage");
  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    page.evaluate(() => void window.open("/quote/new", "_blank")),
  ]);
  await atStep(tab, 1);
  await next(tab);
  await atStep(tab, 2);
  await tab.goBack();
  await atStep(tab, 1);
  await tab.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(tab).toHaveURL(HOME);
});

// 12-21 앱 안 브라우저로 온 손님은 창이 닫혔다 열릴 때마다 홈에서 디자인부터 다시 골랐다
test("쓰다 나온 요청서는 홈에서 쓰던 단계부터 이어 쓴다", async ({ page }) => {
  await fillDraft(page, 1);
  await openFromHome(page);
  await next(page);
  await next(page);
  await next(page);
  await atStep(page, 4);
  await page.getByRole("textbox").first().fill("파란 바다 케이크");
  await page.goto("/");
  await resumeCard(page).click();
  await atStep(page, 4);
  await expect(page.getByRole("textbox").first()).toHaveValue("파란 바다 케이크");
});
