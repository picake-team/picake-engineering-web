import { describe, expect, it } from "vitest";
import { nearestSnapLeft } from "@/apps/web-user/common/hooks/useDragScroll";

// 카드 200 + 사이 12, 양옆 여백 20인 줄(홈 "이런 디자인은 어떠세요?")
const starts = [20, 232, 444, 656, 868];

describe("nearestSnapLeft(놓은 자리에서 가장 가까운 칸)", () => {
  it("가까운 칸으로 간다(줄 안쪽 여백만큼 앞에서 멈춘다)", () => {
    expect(nearestSnapLeft(300, starts, 900, 20)).toBe(212);
    expect(nearestSnapLeft(330, starts, 900, 20)).toBe(424);
  });

  it("맨 앞·맨 끝을 넘지 않는다", () => {
    expect(nearestSnapLeft(5, starts, 900, 20)).toBe(0);
    expect(nearestSnapLeft(520, starts, 540, 20)).toBe(540);
  });

  it("멈추는 칸이 없는 줄은 놓은 자리에 둔다", () => {
    expect(nearestSnapLeft(123, [], 900)).toBeNull();
  });
});
