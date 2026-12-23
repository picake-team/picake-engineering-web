/**
 * 손님 위치를 서버로 보낼 때는 소수 셋째 자리(약 100m)까지만. 요청 주소는 접속 기록에 남는데, 거리순 정렬·동네 이름에는 이 정도면 되고
 * 화면의 "350m" 거리는 기기 안에서 정확한 위치로 잰다(위치 약관 "서버에 저장하지 않습니다", 12-23 검토)
 */
export function coarseCoord(value: number): number {
  return Math.round(value * 1000) / 1000;
}
