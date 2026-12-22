/**
 * 마이페이지 프로필 저장 버튼을 켤지. 바뀐 것이 있고 이름이 있어야 한다.
 * 닉네임은 지울 수 없다(서버가 빈 글을 받지 않아 "일시적인 오류"가 났다) — 있던 닉네임을 비우면 끈다(손님 앱과 같게, 12-23 검토)
 */
export function canSaveProfile(
  before: { name?: string | null; nickname?: string | null; profileImageUrl?: string | null },
  draft: { name: string; nickname: string; imageUrl: string },
): boolean {
  const changed =
    draft.name.trim() !== (before.name ?? "") ||
    draft.nickname.trim() !== (before.nickname ?? "") ||
    draft.imageUrl !== (before.profileImageUrl ?? "");
  const nicknameCleared = !!before.nickname && !draft.nickname.trim();
  return changed && !!draft.name.trim() && !nicknameCleared;
}
