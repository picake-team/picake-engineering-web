import { expect, test, type Locator, type Page } from "@playwright/test";
import { hydrated } from "./helpers/hydrated";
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
          state: { step: at, started: true, draft },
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

/**
 * 홈의 견적 입구 → "쓰던 요청서가 있어요" → 이어 쓰기 → 쓰던 단계.
 * 준비된(React가 붙은) 링크를 눌러 같은 문서 안에서 옮겨 온다(뒤로 갈 곳이 있게)
 */
async function resumeFrom(page: Page, entry: Locator) {
  await page.goto("/");
  await hydrated(entry);
  await entry.click();
  await expect(page).toHaveURL(/\/quote\/new/, FIRST_OPEN);
  const ask = page.getByRole("dialog", { name: "쓰던 요청서가 있어요" });
  await ask.getByRole("button", { name: "이어 쓰기" }).click();
  await expect(ask).toBeHidden();
}

/** "이런 디자인" 줄 끝 견적 카드(쓰던 요청서에 더하는 것 없음) */
const openFromHome = (page: Page) =>
  resumeFrom(page, page.locator('a[href="/quote/new?entry=HOME"]').first());

/** 디자인 카드(쓰던 요청서에 그 디자인 사진을 더한다) */
const openFromDesign = (page: Page) =>
  resumeFrom(page, page.locator('a[href^="/quote/new?"][href*="designId="]').first());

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
test("쓰다 나온 요청서는 다시 들어와 이어 쓰면 쓰던 단계부터다", async ({ page }) => {
  await fillDraft(page, 1);
  await openFromHome(page);
  await next(page);
  await next(page);
  await next(page);
  await atStep(page, 4);
  await page.getByRole("textbox").first().fill("파란 바다 케이크");
  await openFromHome(page);
  await atStep(page, 4);
  await expect(page.getByRole("textbox").first()).toHaveValue("파란 바다 케이크");
});
