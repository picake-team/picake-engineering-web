import { expect, test } from "@playwright/test";
import { findFixtureProductId, pickTomorrow } from "./helpers/fixture-product";

/**
 * 상품 화면의 "이 디자인으로 견적 받기"로 연 요청서. 크기는 사장님이 그 상품에 적은 것 가운데 고르거나 직접 적고,
 * 값이 이미 보이니 예산은 안 골라도 된다(운영자 2027-01-02). 시드에는 견적 상품이 없어 시드 상품의 값·크기만 바꿔 끼운다
 */
const size = (id: string, displayName: string, price: number, visible = "ENABLE") => ({
  id,
  visible,
  displayName,
  lengthCm: 15,
  price,
  description: "",
});

test("상품에서 연 요청서: 그 상품의 크기로 고르고, 예산은 안 골라도 확인까지 간다", async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const productId = await findFixtureProductId(request);
  await page.route(`**/v1/consumer/products/${productId}`, async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.data.orderMethod = "QUOTE";
    json.data.salePrice = 25_000;
    json.data.cakeSizeOptions = [
      size("s-1", "1호", 15_000),
      size("s-2", "2호", 30_000),
      size("s-3", "3호", 90_000, "DISABLE"),
    ];
    await route.fulfill({ response, json });
  });
  const entry = new URLSearchParams({
    entry: "PRODUCT",
    only: "1",
    storeId: "e2e-store",
    name: "E2E 테스트 스토어",
    productId,
    productName: "달력 케이크",
  });
  await page.goto(`/quote/new?${entry}`);

  const next = page.getByRole("button", { name: "다음", exact: true });
  await pickTomorrow(page.locator("body"));
  await next.click();
  await expect(page.getByRole("textbox")).toHaveValue("달력 케이크 디자인으로 부탁드려요.");
  await next.click();

  // 숨긴 크기는 없고, 크기를 골라야 넘어간다
  const no1 = page.getByRole("button", { name: /^1호/ });
  await expect(no1).toContainText("40,000원~");
  await expect(page.getByRole("button", { name: /^3호/ })).toHaveCount(0);
  await expect(next).toBeDisabled();
  await no1.click();
  await expect(next).toBeEnabled();

  // 예산은 고른 크기의 값 바로 위부터. 크기를 바꿔 없어진 칸이면 풀리고, 다시 누르면 안 고른 것이 된다
  await page.getByRole("button", { name: "5만~7만원" }).click();
  await page.getByRole("button", { name: /^2호/ }).click();
  await expect(page.getByRole("button", { name: "7만원까지" })).toBeVisible();
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(1);
  const budget = page.getByRole("button", { name: "7만~10만원" });
  await budget.click();
  await expect(budget).toHaveAttribute("aria-pressed", "true");
  await budget.click();
  await expect(budget).toHaveAttribute("aria-pressed", "false");

  // 사장님이 적은 것에 없는 크기는 직접 적는다
  await page.getByRole("button", { name: /^다른 크기/ }).click();
  await expect(next).toBeDisabled();
  await page.getByRole("textbox", { name: "원하는 크기" }).fill("3호, 15명쯤 먹어요");
  await next.click();
  await expect(page.getByText("다른 크기 · 3호, 15명쯤 먹어요")).toBeVisible();
  await expect(page.getByText("안 정했어요")).toBeVisible();
  await expect(page.getByRole("button", { name: "견적 요청 보내기" })).toBeEnabled();
});
