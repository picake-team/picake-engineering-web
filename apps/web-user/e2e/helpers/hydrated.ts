import { expect, type Locator } from "@playwright/test";

/**
 * 그 칸이 눌릴 준비가 될 때까지 기다린다(React가 붙음). 서버가 그린 화면은 붙기 전에도 보여서, 시험은 사람보다 빨리
 * 엔터를 치거나 뒤로 가 버린다 — 그러면 앱이 아니라 브라우저가 옮긴다
 */
export async function hydrated(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactProps"))))
    .toBe(true);
}
