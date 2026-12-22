/** 처음 사용 안내(SC-69)를 봤는지(이 휴대폰에서 한 번만). 저장이 막히면 매번 보지 않게 본 것으로 친다 */
const KEY = "picake.seller.welcomeSeen";

export function hasSeenWelcome(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return true;
  }
}

export function markWelcomeSeen() {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {
    // 저장 못 해도 화면은 그대로
  }
}

/**
 * 처음 사용 안내로 보낼지. 예시 스토어는 휴대폰 알림을 보내지 않으므로 묻지 않고, 진짜 스토어를 만든 뒤 처음 홈에서 묻는다.
 * 앱 안에서 알림을 아직 묻지 않았고(notDetermined) 안내를 안 봤을 때만
 */
export function shouldOpenWelcome(input: {
  storeLoaded: boolean;
  isDemo: boolean;
  inApp: boolean;
  pushStatus: string;
  seen: boolean;
}): boolean {
  if (!input.storeLoaded || input.isDemo) return false;
  return input.inApp && input.pushStatus === "notDetermined" && !input.seen;
}
