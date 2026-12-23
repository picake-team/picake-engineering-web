/**
 * 이 화면(탭)을 연 사장님 계정과 지금 저장된 출입증의 계정이 같은지 본다(12-23 검토).
 *
 * 출입증은 모든 탭이 같이 쓰는 localStorage에 있고 요청마다 다시 읽는다. 그래서 다른 탭에서 로그아웃하고 다른 계정으로
 * 로그인하면, 옛 계정 화면을 띄워 둔 탭이 새 계정으로 요청했다 — 옛 화면의 "회원 탈퇴"·번호 바꾸기가 새 계정에 적용됐다.
 * 계정이 달라졌으면 요청을 보내지 않고 첫 화면부터 다시 연다.
 */

let pageAccount: string | null = null;

/** 출입증의 계정 번호(sub). 읽지 못하면 null(판단하지 않는다) */
export function tokenAccount(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as {
      sub?: unknown;
    };
    return typeof json.sub === "string" ? json.sub : null;
  } catch {
    return null;
  }
}

/** 이 탭에서 로그인했을 때: 이 화면의 계정을 새로 정한다 */
export function setPageAccount(token: string): void {
  pageAccount = tokenAccount(token);
}

/** 이 화면을 연 계정과 다른 계정의 출입증이면 true. 처음 본 출입증은 이 화면의 계정으로 기억한다 */
export function isOtherAccountToken(token: string): boolean {
  const account = tokenAccount(token);
  if (!account) return false;
  if (pageAccount === null) {
    pageAccount = account;
    return false;
  }
  return pageAccount !== account;
}
