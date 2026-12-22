import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn();
vi.mock("@/apps/web-user/common/config/axios.config", () => ({
  consumerClient: { post: (...args: unknown[]) => post(...args) },
}));

const shrinkPhoto = vi.fn();
vi.mock("@/apps/web-user/features/quote/utils/quote-photo.util", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/apps/web-user/features/quote/utils/quote-photo.util")>();
  return { ...actual, shrinkPhoto: (...args: unknown[]) => shrinkPhoto(...args) };
});

import { uploadApi } from "./upload.api";
import {
  UPLOAD_MAX_SIDE,
  UPLOAD_SHRINK_OVER_BYTES,
} from "@/apps/web-user/features/upload/utils/fit-upload-photo.util";

const file = (name: string, type: string, bytes: number) =>
  new File([new Uint8Array(bytes)], name, { type });

/** 올린 FormData의 file */
const sentFile = () => (post.mock.calls[0][1] as FormData).get("file") as File;

// 줄인 결과 대신 쓸 작은 data URL
const SMALL_JPEG_DATA_URL = `data:image/jpeg;base64,${Buffer.from("jpeg-bytes").toString("base64")}`;

describe("uploadApi.uploadFile — 큰 사진은 줄여서 올린다", () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({ data: { data: { fileUrl: "https://cdn/x.jpg" } } });
    shrinkPhoto.mockReset().mockResolvedValue(SMALL_JPEG_DATA_URL);
  });

  it("10MB 넘는 휴대폰 사진은 긴 변 1600px JPEG로 바꿔 올린다", async () => {
    await uploadApi.uploadFile(file("IMG_0001.PNG", "image/png", 12 * 1024 * 1024));
    expect(shrinkPhoto).toHaveBeenCalledWith(expect.any(File), { maxSide: UPLOAD_MAX_SIDE });
    const sent = sentFile();
    expect(sent.name).toBe("IMG_0001.jpg");
    expect(sent.type).toBe("image/jpeg");
    expect(sent.size).toBeLessThan(1024);
  });

  it("작은 JPEG·PNG·WEBP는 그대로", async () => {
    const small = file("a.jpg", "image/jpeg", UPLOAD_SHRINK_OVER_BYTES);
    await uploadApi.uploadFile(small);
    expect(shrinkPhoto).not.toHaveBeenCalled();
    expect(sentFile().size).toBe(small.size);
    expect(sentFile().name).toBe("a.jpg");
  });

  it("움직이는 GIF는 크더라도 그대로", async () => {
    await uploadApi.uploadFile(file("a.gif", "image/gif", 5 * 1024 * 1024));
    expect(shrinkPhoto).not.toHaveBeenCalled();
    expect(sentFile().type).toBe("image/gif");
  });

  it("서버가 받지 않는 형식(HEIC)은 작아도 JPEG로 바꿔 본다", async () => {
    await uploadApi.uploadFile(file("a.heic", "image/heic", 500 * 1024));
    expect(sentFile().type).toBe("image/jpeg");
  });

  it("브라우저가 읽지 못하면 원본을 보낸다(서버가 판단)", async () => {
    shrinkPhoto.mockRejectedValue(new Error("decode"));
    await uploadApi.uploadFile(file("a.heic", "image/heic", 3 * 1024 * 1024));
    expect(sentFile().name).toBe("a.heic");
  });
});
