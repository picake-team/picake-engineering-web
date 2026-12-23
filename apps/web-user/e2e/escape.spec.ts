import { expect, test } from "@playwright/test";

/** 12-23 검토: 창 위에 뜬 안내를 Esc로 닫으면 아래 창까지 같이 닫혀 고르던 동네가 사라졌다(PC) */
test("창 위에 뜬 안내를 Esc로 닫아도 아래 창은 남는다", async ({ page }) => {
  await page.goto("/");
  const region = page.getByRole("dialog", { name: "지역 설정" });
  // 화면이 준비되기 전에 누른 것은 사라질 수 있어 열릴 때까지
  await expect(async () => {
    if (!(await region.isVisible())) {
      await page.getByRole("button", { name: /^동네 고르기/ }).click();
    }
    await expect(region).toBeVisible({ timeout: 1_000 });
  }).toPass();

  // 위치 권한을 주지 않은 브라우저라 안내 창이 위에 뜬다
  await region.getByRole("button", { name: /현재 위치/ }).click();
  const notice = page.getByRole("dialog", { name: "위치 권한을 확인할 수 없어요" });
  await expect(notice).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(notice).toBeHidden();
  await expect(region).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(region).toBeHidden();
});
