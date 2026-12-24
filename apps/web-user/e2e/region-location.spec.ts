import { expect, test } from "@playwright/test";

/** 12-23 검토: 위치를 기다리며 손으로 고르던 지역을 늦게 온 위치가 덮고 창을 닫아 버렸다(12-08 손님) */
test("위치를 기다리는 동안 손으로 고르면 늦게 온 위치가 덮지 않는다", async ({ page }) => {
  // 시드 스토어가 있는 동네로 잡히게(그대로 두면 창이 닫힌다)
  await page.route("**/api/geocode?**", (route) =>
    route.fulfill({
      json: {
        documents: [
          { region_type: "B", region_1depth_name: "서울특별시", region_2depth_name: "강남구" },
        ],
      },
    }),
  );
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (done) =>
      void setTimeout(
        () =>
          done({
            coords: { latitude: 35.8467, longitude: 127.1292, accuracy: 20 },
            timestamp: Date.now(),
          } as GeolocationPosition),
        1_500,
      );
  });
  await page.goto("/");
  const region = page.getByRole("dialog", { name: "지역 설정" });
  await expect(async () => {
    if (!(await region.isVisible())) {
      await page.getByRole("button", { name: /^동네 고르기/ }).click();
    }
    await expect(region).toBeVisible({ timeout: 1_000 });
  }).toPass();

  await region.getByRole("button", { name: "현재 위치로 설정" }).click();
  await expect(region.getByRole("button", { name: "위치 찾는 중" })).toBeVisible();
  await region.getByRole("button", { name: "초기화" }).click();

  await expect(region.getByRole("button", { name: "현재 위치로 설정" })).toBeEnabled();
  await page.waitForTimeout(2_500);
  await expect(region).toBeVisible();
});
