import { expect, test } from "@playwright/test";

/**
 * 견적 요청서에 직접 올린 사진이 제 크기로 들어가는지.
 *
 * 2026-12-23 상용에서 `picked.map(shrinkPhoto)`의 순번(0·1·2)이 줄일 크기로 들어가 사진이 0픽셀이 됐고, 손님은 요청을 보낼 수
 * 없었다. 단위 시험과 타입 검사는 모두 통과했다 — 캔버스가 없는 곳(jsdom)에서는 보이지 않으므로 실제 브라우저에서 파일을 넣어 본다.
 */
const DRAFT_KEY = "picake:quoteDraft";
const PHOTO_STEP = 4;

function kstDate(daysLater: number) {
  return new Date(Date.now() + daysLater * 86_400_000 + 9 * 3_600_000).toISOString().slice(0, 10);
}

test("견적 요청서: 사진 세 장을 올리면 모두 긴 변 1280으로 줄어 들어간다", async ({ page }) => {
  test.setTimeout(60_000);
  // 앞 칸(날짜·동네)을 채운 요청서를 넣어 사진 칸에서 시작한다
  await page.addInitScript(
    ([key, step, pickupDate]) => {
      if (localStorage.getItem(key as string)) return;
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
        description: "",
        requestNote: "",
        size: null,
        productSizeId: null,
        sizeText: null,
        budgetMin: null,
        budgetMax: null,
      };
      localStorage.setItem(
        key as string,
        JSON.stringify({ state: { step, started: true, draft }, version: 2 }),
      );
    },
    [DRAFT_KEY, PHOTO_STEP, kstDate(7)] as const,
  );
  await page.goto("/quote/new");
  await expect(page.getByRole("button", { name: /참고할 사진을 올려 주세요/ })).toBeVisible();

  // 휴대폰 사진처럼 큰 그림(2400×1800) 세 장을 브라우저에서 만들어 넣는다(사진 파일을 레포에 두지 않게)
  const files = await page.evaluate(() =>
    ["#f97316", "#0ea5e9", "#22c55e"].map((color) => {
      const canvas = document.createElement("canvas");
      canvas.width = 2400;
      canvas.height = 1800;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 2400, 1800);
      return canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
    }),
  );
  await page.locator('input[type="file"]').setInputFiles(
    files.map((base64, i) => ({
      name: `cake-${i + 1}.jpg`,
      mimeType: "image/jpeg",
      buffer: Buffer.from(base64, "base64"),
    })),
  );

  const sizes = () =>
    page.evaluate(async (key) => {
      const { photos } = JSON.parse(localStorage.getItem(key)!).state.draft as {
        photos: { dataUrl: string }[];
      };
      return Promise.all(
        photos.map(
          ({ dataUrl }) =>
            new Promise<string>((resolve) => {
              const img = new Image();
              img.onload = () => resolve(`${img.naturalWidth}x${img.naturalHeight}`);
              img.onerror = () => resolve("깨짐");
              img.src = dataUrl;
            }),
        ),
      );
    }, DRAFT_KEY);
  await expect.poll(sizes, { timeout: 15_000 }).toEqual(["1280x960", "1280x960", "1280x960"]);
});
