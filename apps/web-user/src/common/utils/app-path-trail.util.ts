/**
 * 손님 웹 안에서 지금 화면 바로 앞에 있던 화면. 스토어·상품으로 어디서 왔는지 볼 때 쓴다(기획 I-119).
 * 공통 틀(RootWrapperLayout)이 화면마다 적는다. 화면이 먼저 그려져 그 화면이 스스로 적어도 같은 값이고,
 * 페이지를 통째로 새로 열면(로그인 다녀오기·새로고침) 앞 화면은 없다.
 */
let current: string | null = null;
let previous: string | null = null;

export function noteAppPath(pathname: string): void {
  if (pathname === current) return;
  previous = current;
  current = pathname;
}

export function getPreviousAppPath(): string | null {
  return previous;
}
