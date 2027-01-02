/**
 * 고르는 칸(칩·탭·크기·예산·거른 조건)의 고른 모양(운영자 2027-01-02): 흰 바탕 + 주황 테두리 1.5 + 주황 굵은 글씨.
 * 0.5는 안쪽 그림자라 골라도 칸 크기가 바뀌지 않는다. 쓰는 칸에 `border`를 두고, 안 고른 칸은 `border-gray-100 bg-white`.
 * 전에는 연한 주황 바탕(primary-50)이었다 — 고른 칸에는 바탕색을 다시 쓰지 않는다
 */
export const PICKED_CLASS =
  "border-primary bg-white font-bold text-primary ring-[0.5px] ring-inset ring-primary";
