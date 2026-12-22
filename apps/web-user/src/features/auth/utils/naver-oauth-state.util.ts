/**
 * 소셜 로그인 state — 로그인 요청에 붙이는 이 탭만의 임의 값(네이버 필수, 남이 만든 로그인 결과를 받지 않으려고).
 * 처음엔 네이버만 썼고, 2026-12-22 전체 검토에서 카카오·구글·애플도 같은 값을 붙여 콜백에서 확인한다(남이 자기 계정으로 시작한
 * 로그인의 돌아오는 주소를 보내 손님을 그 계정으로 로그인시키는 일을 막으려고). 이름은 네이버 때 그대로 둔다(저장 키가 바뀌면
 * 배포 순간 로그인 중이던 사람이 막힘).
 * 이 탭의 sessionStorage에 두고, 콜백에서 돌아온 state가 이 탭이 만든 값인지 먼저 확인한 뒤 서버에 code와 함께 보낸다.
 * 네이버 로그인은 같은 탭(앱 웹뷰·인앱 브라우저 포함, 네이버 앱으로 로그인해도 원래 화면이 이어 받음)으로 돌아와서 저장한 값이 남아 있다.
 *
 * 값 하나만 두고 콜백마다 지우면, 네이버 동의 화면에서 "취소"한 뒤 다시 시도할 때 네이버가 앞 시도의 state를 돌려줘
 * "로그인을 확인하지 못했어요"가 떴다(2026-11-16 staging, 운영자 첫 가입). 그래서 아직 통과하지 않은 값은 다시 쓰고(보통 하나,
 * 혹시 여러 개가 생겨도 최근 5개까지 기억), 그중 하나와 같으면 통과시킨다. 통과한 값만 지운다(취소·실패로 돌아온 값은 남겨 다시 시도할 때 쓴다).
 * 30분은 마지막으로 로그인 주소를 만든 때부터 센다 — 처음 만든 때부터 세면 로그인 화면을 오래 열어 둔 뒤 네이버를 다 거쳐 돌아왔을 때
 * 첫 시도가 막혔다(11-16 검토).
 * 이 탭 밖에서는 값을 알 수 없으니 남이 만든 로그인 결과를 막는 것은 그대로다.
 */
const KEY = "picake:naver-oauth-state";
/** 동의 화면에서 휴대폰 확인까지 하는 사람도 넉넉히(가입표 수명과 같게) */
const TTL_MS = 30 * 60 * 1000;
const MAX_STATES = 5;

interface IssuedState {
  s: string;
  t: number;
}

function randomState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 저장된 값 목록(오래된 것은 뺌). 예전 모양(값 하나 문자열)도 읽는다 */
function readStates(storage: Storage, now: number): IssuedState[] {
  const raw = storage.getItem(KEY);
  if (!raw) return [];
  let list: IssuedState[];
  try {
    const parsed: unknown = JSON.parse(raw);
    list = Array.isArray(parsed)
      ? parsed.filter(
          (x): x is IssuedState =>
            typeof x === "object" &&
            x !== null &&
            typeof (x as IssuedState).s === "string" &&
            typeof (x as IssuedState).t === "number",
        )
      : [];
  } catch {
    list = /^[0-9a-f]{32}$/.test(raw) ? [{ s: raw, t: now }] : [];
  }
  return list.filter((x) => now - x.t >= 0 && now - x.t <= TTL_MS);
}

function writeStates(storage: Storage, list: IssuedState[]): void {
  if (list.length === 0) storage.removeItem(KEY);
  else storage.setItem(KEY, JSON.stringify(list.slice(-MAX_STATES)));
}

/**
 * 로그인 시작 주소에 붙일 state. 아직 쓰지 않은 값이 있으면 가장 최근 값을 다시 쓰고(로그인 버튼이 여러 곳이어도 같은 값)
 * 그 값의 30분을 지금부터 다시 센다. 없으면 새로 만들어 저장한다. 저장소를 못 쓰면 저장 없이 새 값(콜백에서 막힌다).
 */
export function getOrCreateNaverOAuthState(): string {
  try {
    const storage = window.sessionStorage;
    const now = Date.now();
    const list = readStates(storage, now);
    const latest = list[list.length - 1];
    if (latest) {
      writeStates(storage, [...list.slice(0, -1), { s: latest.s, t: now }]);
      return latest.s;
    }
    const state = randomState();
    writeStates(storage, [...list, { s: state, t: now }]);
    return state;
  } catch {
    return randomState();
  }
}

/**
 * 콜백으로 돌아온 state가 이 탭이 30분 안에 만든 값 중 하나인지. 없거나 다르면 false.
 * 저장소를 아예 못 쓰는 브라우저(모든 쿠키·사이트 데이터 차단 등)는 확인할 수 없어 막는다(남이 만든 로그인 결과를 받지 않게, 11-16 검토).
 */
export function isNaverOAuthStateValid(returned: string | null | undefined): boolean {
  if (!returned) return false;
  try {
    return readStates(window.sessionStorage, Date.now()).some((x) => x.s === returned);
  } catch {
    return false;
  }
}

/** 확인을 통과한 state를 지운다 — 같은 로그인 결과를 두 번 쓰지 않고, 다음 로그인은 새 값 */
export function consumeNaverOAuthState(used: string): void {
  try {
    const storage = window.sessionStorage;
    writeStates(
      storage,
      readStates(storage, Date.now()).filter((x) => x.s !== used),
    );
  } catch {
    // 지울 수 없으면 30분 뒤 저절로 못 쓰게 된다
  }
}

/**
 * 소셜 로그인 콜백에서 주소의 state를 확인한다. 통과하면 지운다(같은 로그인 결과를 두 번 쓰지 않게).
 * 취소하고 돌아온 경우(code 없음)는 지우지 않는다 — 다시 시도할 때 로그인 회사가 앞 시도의 state를 돌려줄 때가 있다.
 */
export function checkOAuthCallbackState(code: string | null, state: string | null): boolean {
  const valid = isNaverOAuthStateValid(state);
  if (code && state && valid) consumeNaverOAuthState(state);
  return valid;
}
