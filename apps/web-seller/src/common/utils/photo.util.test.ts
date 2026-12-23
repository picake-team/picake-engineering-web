import { describe, expect, it, vi } from "vitest";
import { fitPhotoForUpload, UPLOAD_MAX_BYTES } from "@/apps/web-seller/common/utils/photo.util";

const MB = 1024 * 1024;
const photo = (name: string, type: string, size: number) =>
  Object.defineProperty(new File(["x"], name, { type }), "size", { value: size });
const shrunk = vi.fn(async () => `data:image/jpeg;base64,${btoa("small")}`);

describe("올리기 전에 사진 맞추기", () => {
  it("휴대폰 원본(15MB)은 줄여서 .jpg로 — 전에는 '10MB 이하로'에서 막혔다", async () => {
    const out = await fitPhotoForUpload(photo("IMG_1.JPG", "image/jpeg", 15 * MB), shrunk);
    expect(out.name).toBe("IMG_1.jpg");
    expect(out.type).toBe("image/jpeg");
    expect(out.size).toBe(5);
  });

  it("작은 사진·투명할 수 있는 로고 PNG·GIF는 그대로", async () => {
    for (const f of [
      photo("a.jpg", "image/jpeg", MB),
      photo("logo.png", "image/png", 5 * MB),
      photo("a.gif", "image/gif", 5 * MB),
    ]) {
      await expect(fitPhotoForUpload(f, shrunk)).resolves.toBe(f);
    }
    const huge = photo("logo.png", "image/png", UPLOAD_MAX_BYTES + 1);
    await expect(fitPhotoForUpload(huge, shrunk)).resolves.not.toBe(huge);
  });

  it("형식을 모르는 파일은 한도 안이면 원본 그대로(투명한 PNG일 수 있음), 브라우저가 못 읽는 사진도 원본 — 서버가 판단하게", async () => {
    const unknown = photo("1000012345", "", MB);
    await expect(fitPhotoForUpload(unknown, shrunk)).resolves.toBe(unknown);
    const hugeUnknown = photo("1000012345", "", 15 * MB);
    expect((await fitPhotoForUpload(hugeUnknown, shrunk)).name).toBe("1000012345.jpg");
    const heic = photo("a.heic", "image/heic", MB);
    const fail = vi.fn().mockRejectedValue(new Error("못 읽음"));
    await expect(fitPhotoForUpload(heic, fail)).resolves.toBe(heic);
  });
});
