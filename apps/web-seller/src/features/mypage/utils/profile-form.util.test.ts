import { describe, expect, it } from "vitest";
import { canSaveProfile } from "./profile-form.util";

const before = { name: "김사장", nickname: "달콤", profileImageUrl: null };

describe("마이페이지 프로필 저장 버튼", () => {
  it("바뀐 것이 없거나 이름이 비면 끈다", () => {
    expect(canSaveProfile(before, { name: "김사장", nickname: "달콤", imageUrl: "" })).toBe(false);
    expect(canSaveProfile(before, { name: "  ", nickname: "달콤", imageUrl: "" })).toBe(false);
  });

  it("있던 닉네임을 비우면 끈다(서버가 빈 닉네임을 받지 않음, 12-23)", () => {
    expect(canSaveProfile(before, { name: "김사장님", nickname: "  ", imageUrl: "" })).toBe(false);
  });

  it("닉네임이 원래 없으면 비워 둔 채 이름만 바꿀 수 있다", () => {
    const noNick = { name: "김사장", nickname: null, profileImageUrl: null };
    expect(canSaveProfile(noNick, { name: "김사장님", nickname: "", imageUrl: "" })).toBe(true);
  });

  it("닉네임을 바꾸면 켠다", () => {
    expect(canSaveProfile(before, { name: "김사장", nickname: "달콤케이크", imageUrl: "" })).toBe(
      true,
    );
  });
});
