import { expect, test, type Page } from "@playwright/test";
import { findFixtureProductId, pickTomorrow } from "./helpers/fixture-product";

/**
 * 사이즈 금액은 더할 돈("+20,000원")이 아니라 그 사이즈로 사면 내는 값이고, 상품 화면과 예약 창이 같아야 한다.
 * 하나뿐인 사이즈는 미리 골라 둔다(운영자 2027-01-02). 시드 상품은 사이즈가 하나라 값만 바꿔 끼운다
 */
const size = (id: string, displayName: string, lengthCm: number, price: number) => ({
  id,
  visible: "ENABLE",
  displayName,
  lengthCm,
  price,
  description: "",
});
const option = (id: string, type: string, name: string, more: object) => ({
  id,
  type,
  name,
  visible: "ENABLE",
  ...more,
});
const taste = option("taste", "SINGLE_SELECT", "맛", {
  required: true,
  choices: [
    { id: "choco", label: "초콜릿", price: 0, visible: "ENABLE" },
    { id: "vanilla", label: "바닐라", price: 2_000, visible: "ENABLE" },
  ],
});

async function openProduct(page: Page, productId: string, product: object) {
  await page.route(`**/v1/consumer/products/${productId}`, async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    Object.assign(json.data, { salePrice: 70_000, originalPrice: 70_000 }, product);
    await route.fulfill({ response, json });
  });
  await page.goto(`/product/${productId}`);
  await expect(page.getByText(/^70,000원~?$/).first()).toBeVisible();
}

test("사이즈마다 내는 값이 상품 화면과 예약 창에 똑같이 보이고, 고르면 다음 목록이 열린다", async ({
  page,
  request,
}) => {
  // 가장 작은 휴대폰: 저절로 열린 목록의 끝이 아래 버튼 줄에 가려지지 않는다
  await page.setViewportSize({ width: 320, height: 568 });
  await openProduct(page, await findFixtureProductId(request), {
    cakeSizeOptions: [
      size("s1", "1호", 15, 0),
      size("s2", "2호", 18, 20_000),
      size("s3", "3호", 21, 40_000),
    ],
    customOptions: [taste],
  });
  await page.getByText("사이즈·옵션", { exact: true }).click();
  await expect(page.getByText("90,000원", { exact: true })).toBeVisible();
  await expect(page.getByText("+2,000원", { exact: true })).toBeVisible();
  await expect(page.getByText("+0원")).toHaveCount(0);

  await page.getByRole("button", { name: "예약신청" }).click();
  const sheet = page.getByRole("dialog");
  const row = (text: string) => sheet.getByRole("listitem").filter({ hasText: text });
  await sheet.getByRole("button", { name: "픽업할 날짜와 시간을 선택해주세요" }).click();
  await pickTomorrow(sheet);
  await sheet
    .getByRole("button", { name: /^(오전|오후) \d{1,2}:\d{2}$/ })
    .first()
    .click();
  await sheet.getByRole("button", { name: "선택완료" }).click();

  // 날짜를 고르면 사이즈 목록이, 사이즈를 고르면 꼭 골라야 하는 맛 목록이 저절로 열린다
  await expect(row("1호")).toHaveText("1호15cm70,000원");
  await expect(row("3호")).toBeInViewport({ ratio: 1 });
  await row("2호").click();
  await expect(row("바닐라")).toBeInViewport({ ratio: 1 });
  await row("바닐라").click();
  await expect(sheet.getByText("92,000원", { exact: true })).toBeVisible();
});

test("하나뿐인 사이즈는 골라져 있고, 달력에 다시 다녀와도 글 칸으로 옮기지 않는다", async ({
  page,
  request,
}) => {
  await openProduct(page, await findFixtureProductId(request), {
    cakeSizeOptions: [size("s1", "1호", 15, 0)],
    customOptions: [
      option("lettering", "TEXT", "문구", { required: false, maxLength: 20, placeholder: "문구" }),
    ],
  });
  await page.getByRole("button", { name: "예약신청" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("button", { name: "사이즈 선택" })).toContainText("70,000원");

  const pick = async (time: number) => {
    await sheet
      .getByRole("button", { name: /^(오전|오후) \d{1,2}:\d{2}$/ })
      .nth(time)
      .click();
    await sheet.getByRole("button", { name: "선택완료" }).click();
  };
  await sheet.getByRole("button", { name: "픽업할 날짜와 시간을 선택해주세요" }).click();
  await pickTomorrow(sheet);
  await pick(0);
  // 처음 한 번만 다음에 적을 칸으로 데려간다(다시 옮기면 다 적은 뒤에도 키보드가 떴다)
  const lettering = sheet.getByPlaceholder("문구", { exact: true });
  await expect(lettering).toBeFocused();
  await sheet.getByText("픽업날짜 선택").click();
  await sheet.getByRole("button", { name: /^\d{4}년 \d{1,2}월 \d{1,2}일/ }).click();
  await pick(1);
  await expect(lettering).toBeVisible();
  await expect(lettering).not.toBeFocused();
});

test("보일 사이즈와 옵션이 없으면 '사이즈·옵션' 탭이 없다", async ({ page, request }) => {
  await openProduct(page, await findFixtureProductId(request), {
    cakeSizeOptions: null,
    customOptions: [],
  });
  await expect(page.getByText("이용안내", { exact: true })).toBeVisible();
  await expect(page.getByText("사이즈·옵션", { exact: true })).toHaveCount(0);
});
