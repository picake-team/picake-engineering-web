/**
 * 픽업 시각은 늘 한국 시각이다. 달력·시각 창과 날짜 글은 기기 시계(getFullYear·getHours…)로 값을 꺼내므로,
 * 받은 시각은 한국 시계로 맞춘 Date로 바꿔 넘기고(toKstWall) 서버에 보낼 때 실제 시각으로 되돌린다(fromKstWall).
 * 한국 기기에서는 둘 다 그대로다. 전에는 해외 기기에서 고른 시각이 그 나라 시각으로 들어가 중국에서 오후 2시를
 * 고르면 가게에는 오후 3시로 갔고, 예약 화면의 픽업 시각도 그 나라 시각으로 보였다(12-23 검토, 견적은 quote-time.util)
 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 실제 시각 → 한국 시계의 연·월·일·요일·시·분을 담은 Date. 보여 주거나 달력에 넘길 때만 쓴다(비교·전송 금지) */
export function toKstWall(at: Date | string | number): Date {
  const k = new Date(new Date(at).getTime() + KST_OFFSET_MS);
  return new Date(
    k.getUTCFullYear(),
    k.getUTCMonth(),
    k.getUTCDate(),
    k.getUTCHours(),
    k.getUTCMinutes(),
    k.getUTCSeconds(),
    k.getUTCMilliseconds(),
  );
}

/** 달력·시각 창에서 고른 한국 시각 → 서버에 보낼 실제 시각 */
export function fromKstWall(wall: Date): Date {
  return new Date(
    Date.UTC(
      wall.getFullYear(),
      wall.getMonth(),
      wall.getDate(),
      wall.getHours(),
      wall.getMinutes(),
      wall.getSeconds(),
      wall.getMilliseconds(),
    ) - KST_OFFSET_MS,
  );
}

/** 지금 한국 시계(달력의 오늘, D-day, 지난 시각 가리기) */
export function kstWallNow(): Date {
  return toKstWall(Date.now());
}
