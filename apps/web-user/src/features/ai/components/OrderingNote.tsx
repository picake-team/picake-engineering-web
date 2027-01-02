import { AI_GUIDE_URL } from "@/apps/web-user/features/ai/constants/service-guide.constant";

/**
 * 이 화면의 케이크를 어떻게 주문하는지 한 줄(기획 I-110). 눈으로 보는 손님에게는 버튼으로 충분해서 화면 읽기와,
 * 화면을 글로만 읽는 AI(검색·챗봇)에게만 준다. 그런 AI는 여기 적힌 주소에서 채운 링크 만드는 법까지 찾는다
 */
export function OrderingNote({ children }: { children: string }) {
  // relative: sr-only는 화면에서 떼어 놓는 칸(absolute)이라, 기준이 없으면 PC에서 화면 아래에 빈 칸이 생겨 앱 전체가 밀린다
  return (
    <div className="relative">
      <p className="sr-only">{`${children} AI로 케이크를 찾고 주문하는 법: ${AI_GUIDE_URL}`}</p>
    </div>
  );
}
