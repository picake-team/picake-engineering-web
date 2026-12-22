import { afterEach, describe, expect, it, vi } from "vitest";
import { copyFallbackMessage, copyText } from "@/apps/web-user/common/utils/clipboard.util";

describe("복사(12-23 — 막혀도 '복사했어요'라고 하던 것)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubDocument(execResult: boolean) {
    const el = { value: "", style: {}, setAttribute: vi.fn(), select: vi.fn() };
    const doc = {
      createElement: vi.fn(() => el),
      body: { appendChild: vi.fn(), removeChild: vi.fn() },
      execCommand: vi.fn(() => execResult),
    };
    vi.stubGlobal("document", doc);
    return { doc, el };
  }

  it("clipboard API가 되면 그걸로", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    vi.stubGlobal("window", { isSecureContext: true });
    await expect(copyText("110-123-456789")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("110-123-456789");
  });

  it("clipboard API가 막히면 예전 방식으로, 그것도 안 되면 false", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("NotAllowedError"));
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    vi.stubGlobal("window", { isSecureContext: true });
    const { doc, el } = stubDocument(true);
    await expect(copyText("110-123-456789")).resolves.toBe(true);
    expect(el.value).toBe("110-123-456789");
    expect(doc.execCommand).toHaveBeenCalledWith("copy");

    stubDocument(false);
    await expect(copyText("110-123-456789")).resolves.toBe(false);
  });

  it("바깥 앱을 못 열고 복사도 안 됐으면 값을 띠에 보인다(안내에 값이 있으면 그대로)", () => {
    expect(copyFallbackMessage("전화번호를 복사했어요", "02-123-4567", true)).toBe(
      "전화번호를 복사했어요",
    );
    expect(copyFallbackMessage("전화번호를 복사했어요", "02-123-4567", false)).toBe(
      "복사하지 못했어요 · 02-123-4567",
    );
    expect(
      copyFallbackMessage("카카오톡에서 '픽케이크' 채널을 찾아 주세요", "픽케이크", false),
    ).toBe("카카오톡에서 '픽케이크' 채널을 찾아 주세요");
  });
});
