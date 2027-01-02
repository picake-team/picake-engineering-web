import { describe, expect, it, vi } from "vitest";

describe("앞 화면 기억 (I-119)", () => {
  it("화면과 공통 틀이 같은 주소를 두 번 적어도 앞 화면은 그대로다", async () => {
    vi.resetModules();
    const { getPreviousAppPath, noteAppPath } =
      await import("@/apps/web-user/common/utils/app-path-trail.util");
    expect(getPreviousAppPath()).toBeNull();
    noteAppPath("/search");
    expect(getPreviousAppPath()).toBeNull();
    noteAppPath("/store/s1"); // 화면이 먼저
    noteAppPath("/store/s1"); // 공통 틀이 나중
    expect(getPreviousAppPath()).toBe("/search");
    noteAppPath("/product/p1");
    expect(getPreviousAppPath()).toBe("/store/s1");
  });
});
