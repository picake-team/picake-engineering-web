import { ProductCategoryType } from "@/apps/web-user/features/product/types/product.type";
import { kstMonthDay } from "@/apps/web-user/common/utils/date.util";

/**
 * 철마다 바뀌는 것은 모두 이 표 하나에서 정한다(2026-12-31, 전에는 네 파일에 흩어져 있었다).
 * 한국 날짜가 되면 저절로 나오고 지나면 저절로 들어간다 — 그날 배포할 필요가 없다.
 *
 * - 새 철을 더하기·날짜 바꾸기: 여기 한 줄만. `season.constant.test.ts`가 디자인이 있는지, 누르면 결과가 나오는지 본다
 * - 둘이 겹치면 표에서 위에 있는 것이 먼저 나온다
 * - 홈 배너·인스타처럼 사람 손이 가는 일과 준비 시작일은 hq `marketing/seasons.md`
 */
export type SeasonKey =
  | "CHRISTMAS"
  | "EXAM_PASS"
  | "NEW_YEAR"
  | "VALENTINE"
  | "GRADUATION"
  | "WHITE_DAY"
  | "ENTRANCE"
  | "PARENTS_DAY"
  | "TEACHERS_DAY"
  | "HALLOWEEN";

export interface Season {
  /** 화면에 보이는 이름(홈 칸·디자인 해시태그) */
  label: string;
  /** 보이는 때 [월, 일]. 처음·끝 날 포함, 해를 넘겨도 된다 */
  from: [number, number];
  to: [number, number];
  /** 검색 첫 화면 "추천 검색어" 앞에 붙는 말. 카테고리로 이어지는 말만(KEYWORD_CATEGORY) */
  searchWords?: string[];
  /** 홈 "어떤 날" 맨 앞 동그란 칸. 누르면 그 카테고리 디자인(q가 있으면 그 말에 맞는 것부터) */
  occasion?: { designId: string; category: ProductCategoryType; q?: string };
  /** 홈 카테고리 맨 앞 칸 아이콘(public/images/contents). 그림이 있는 철만 */
  categoryIcon?: string;
  /** 홈 "케이크 디자인" 맨 앞 카드 */
  magazine?: { designId: string; title: string; subtitle: string };
}

const C = ProductCategoryType;

export const SEASONS: Record<SeasonKey, Season> = {
  CHRISTMAS: {
    label: "크리스마스",
    from: [11, 1],
    to: [12, 25],
    // 12/26부터는 "연말"도 권하지 않는다(크리스마스 디자인이 안 보여 결과가 없음, 2026-11-28 결정 8번)
    searchWords: ["크리스마스", "연말"],
    occasion: { designId: "christmas-wreath-lettering", category: C.SEASON },
    categoryIcon: "category-christmas.svg",
    magazine: {
      designId: "christmas-wreath-lettering",
      title: "크리스마스엔\n초록 리스",
      subtitle: "12월 예약은 미리 해 두세요",
    },
  },
  EXAM_PASS: { label: "합격", from: [11, 1], to: [11, 30], searchWords: ["합격"] },
  // 디자인이 두 장뿐이라 홈 칸은 두지 않는다(6장이 넘으면 occasion·magazine을 더한다)
  NEW_YEAR: { label: "신년", from: [12, 1], to: [1, 31] },
  VALENTINE: {
    label: "발렌타인",
    from: [1, 15],
    to: [2, 14],
    searchWords: ["발렌타인"],
    occasion: {
      designId: "valentine-red-heart-love-bento",
      category: C.COUPLE,
      q: "발렌타인",
    },
    magazine: {
      designId: "valentine-red-heart-love-bento",
      title: "발렌타인엔\n빨간 하트",
      subtitle: "둘이 먹기 좋은 작은 크기",
    },
  },
  // 초등학교 졸업식은 12월 말~1월이 많고 대학은 2월이라 크리스마스 다음 날부터 2월 끝까지
  GRADUATION: {
    label: "졸업",
    from: [12, 26],
    to: [2, 28],
    searchWords: ["졸업"],
    occasion: { designId: "graduation-cap-you-did-it", category: C.CONGRATS, q: "졸업" },
    magazine: {
      designId: "graduation-cap-you-did-it",
      title: "졸업 축하는\n학사모 케이크",
      subtitle: "받침 글자는 원하는 말로",
    },
  },
  WHITE_DAY: {
    label: "화이트데이",
    from: [2, 15],
    to: [3, 14],
    searchWords: ["화이트데이"],
    occasion: { designId: "white-heart-red-organza", category: C.COUPLE, q: "화이트데이" },
    magazine: {
      designId: "white-heart-red-organza",
      title: "화이트데이엔\n하얀 하트",
      subtitle: "글자는 하고 싶은 말로",
    },
  },
  ENTRANCE: { label: "입학", from: [2, 10], to: [3, 15], searchWords: ["입학"] },
  PARENTS_DAY: {
    label: "어버이날",
    from: [4, 20],
    to: [5, 8],
    searchWords: ["어버이날"],
    occasion: { designId: "strawberry-carnation-petal", category: C.THANKS, q: "어버이날" },
    magazine: {
      designId: "strawberry-carnation-petal",
      title: "어버이날엔\n딸기 카네이션",
      subtitle: "꽃잎과 딸기를 가득 올려서",
    },
  },
  TEACHERS_DAY: {
    label: "스승의날",
    from: [5, 1],
    to: [5, 15],
    searchWords: ["스승의날"],
    occasion: { designId: "thank-you-flower", category: C.THANKS, q: "스승의날" },
  },
  // 디자인이 두 장뿐이라 홈 칸은 두지 않는다
  HALLOWEEN: { label: "할로윈", from: [10, 1], to: [10, 31] },
};

const SEASON_KEYS = Object.keys(SEASONS) as SeasonKey[];

/** 오늘(한국 날짜)이 그 철인지 */
export function isSeasonOn(key: SeasonKey, now = new Date()): boolean {
  const { from, to } = SEASONS[key];
  const [m, d] = kstMonthDay(now);
  const today = m * 100 + d;
  const start = from[0] * 100 + from[1];
  const end = to[0] * 100 + to[1];
  return start <= end ? today >= start && today <= end : today >= start || today <= end;
}

/** 지금 철들(표 순서). 홈은 서버가 정해 넘긴다 — 서버 그림과 휴대폰 그림이 어긋나지 않게 */
export const seasonsOn = (now = new Date()): SeasonKey[] =>
  SEASON_KEYS.filter((key) => isSeasonOn(key, now));
