import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isBrokenDraftPhoto,
  shrinkPhoto,
} from "@/apps/web-user/features/quote/utils/quote-photo.util";

const photo = (name = "a.jpg") => new File([new Uint8Array(10)], name, { type: "image/jpeg" });

/** 브라우저의 Image·canvas 대신: 사진 크기를 정하고, 만들어진 캔버스 크기를 돌려준다 */
function stubBrowser(size: { width: number; height: number }, dataUrl?: string) {
  const canvases: { width: number; height: number }[] = [];
  vi.stubGlobal("URL", { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined });
  vi.stubGlobal(
    "Image",
    class {
      naturalWidth = size.width;
      naturalHeight = size.height;
      onload: (() => void) | null = null;
      set src(_: string) {
        queueMicrotask(() => this.onload?.());
      }
    },
  );
  vi.stubGlobal("document", {
    createElement: () => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({ fillRect: () => undefined, drawImage: () => undefined }),
        toDataURL: () =>
          dataUrl ??
          (canvas.width && canvas.height
            ? `data:image/jpeg;base64,${canvas.width}x${canvas.height}`
            : "data:,"),
      };
      canvases.push(canvas);
      return canvas;
    },
  });
  return canvases;
}

describe("shrinkPhoto", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("긴 쪽 1280px로 줄이고, 올릴 때는 준 크기로", async () => {
    const canvases = stubBrowser({ width: 4000, height: 3000 });
    await shrinkPhoto(photo());
    await shrinkPhoto(photo(), { maxSide: 1600 });
    expect(canvases.map((c) => [c.width, c.height])).toEqual([
      [1280, 960],
      [1600, 1200],
    ]);
  });

  it("여러 장을 골라도 모두 같은 크기로 줄인다(견적 요청서 사진 고르기와 같은 모양)", async () => {
    const canvases = stubBrowser({ width: 4000, height: 3000 });
    const files = [photo("1.jpg"), photo("2.jpg"), photo("3.jpg")];
    // @ts-expect-error map의 순번(숫자)은 { maxSide } 자리에 못 들어간다 — 12-23에 이 모양 때문에 첫 사진이 0픽셀이 됐다
    void files.map.bind(files, shrinkPhoto);
    await Promise.all(files.map((file) => shrinkPhoto(file)));
    expect(canvases.map((c) => c.width)).toEqual([1280, 1280, 1280]);
  });

  it("캔버스가 비면 빈 파일을 만들지 않고 실패한다", async () => {
    stubBrowser({ width: 4000, height: 3000 }, "data:,");
    await expect(shrinkPhoto(photo())).rejects.toThrow();
  });
});

describe("isBrokenDraftPhoto — 기기에 남은 요청서의 깨진 사진", () => {
  const good = `data:image/jpeg;base64,${"A".repeat(5000)}`;
  it("직접 올린 사진이 비었거나 몇 픽셀짜리면 깨진 것", () => {
    expect(isBrokenDraftPhoto({ dataUrl: "data:," })).toBe(true);
    expect(isBrokenDraftPhoto({ dataUrl: `data:image/jpeg;base64,${"A".repeat(800)}` })).toBe(true);
    expect(isBrokenDraftPhoto({ dataUrl: good })).toBe(false);
  });
  it("디자인 모음·상품 사진은 주소라 그대로 둔다", () => {
    expect(isBrokenDraftPhoto({ dataUrl: "/images/designs/a-s.webp", designId: "a" })).toBe(false);
    expect(
      isBrokenDraftPhoto({
        dataUrl: "https://static.x/a.jpg",
        remoteUrl: "https://static.x/a.jpg",
      }),
    ).toBe(false);
  });
});
