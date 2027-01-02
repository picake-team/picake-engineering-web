import { describe, expect, it } from "vitest";
import {
  cancelBars,
  cancelText,
  hourlyColumns,
  leadDayColumns,
  leadDayText,
  previousPeriodLabel,
  readPeriod,
  soleTopIndex,
  sourceBars,
  topSourceText,
  trendBasisLabel,
  visitorColumns,
  weekdayColumns,
  weekOfMonthLabel,
} from "@/apps/web-seller/features/statistics/utils/statistics-view.util";
import type { VisitorOverviewResponseDto } from "@/apps/web-seller/features/statistics/types/statistics.dto";

const TODAY = "2027-01-07"; // 목요일
const period = (query: string) => readPeriod(new URLSearchParams(query), TODAY);

describe("주소에 적힌 기간", () => {
  it("아무것도 없으면 오늘 포함 최근 7일", () => {
    expect(period("")).toEqual({ preset: "recent7", start: "2027-01-01", end: TODAY });
    expect(period("range=모르는값")).toMatchObject({ preset: "recent7" });
    // 객체에 원래 있는 이름을 기간으로 읽지 않는다
    expect(period("range=toString")).toMatchObject({ preset: "recent7" });
  });

  it("고른 칩마다 시작하는 날", () => {
    expect(period("range=today").start).toBe(TODAY);
    expect(period("range=week").start).toBe("2027-01-04"); // 월요일
    expect(period("range=month").start).toBe("2027-01-01");
    expect(period("range=recent90").start).toBe("2026-10-10");
  });

  it("직접 고른 기간은 주소의 날짜 그대로, 없는 날·거꾸로·앞날이면 무시", () => {
    expect(period("start=2026-12-28&end=2027-01-03")).toEqual({
      preset: "custom",
      start: "2026-12-28",
      end: "2027-01-03",
    });
    for (const bad of [
      "start=2026-02-30&end=2026-03-01",
      "start=2027-01-03&end=2026-12-28",
      "start=2027-01-03&end=2027-01-08",
      "start=2027-01-03",
    ]) {
      expect(period(bad).preset, bad).toBe("recent7");
    }
  });
});

describe("견주는 기간 이름", () => {
  it("하루면 전날, 아니면 며칠인지", () => {
    expect(previousPeriodLabel(TODAY, TODAY)).toBe("전날");
    expect(previousPeriodLabel("2027-01-01", TODAY)).toBe("이전 7일");
  });
});

describe("가장 많은 것", () => {
  it("하나뿐일 때만 말한다", () => {
    expect(soleTopIndex([1, 3, 2])).toBe(1);
    expect(soleTopIndex([3, 1, 3])).toBe(-1);
    expect(soleTopIndex([0, 0])).toBe(-1);
    expect(soleTopIndex([])).toBe(-1);
  });
});

describe("막대", () => {
  it("요일은 일~토, 시간은 빈 시각도 0으로 스물네 칸", () => {
    expect(
      weekdayColumns([
        { weekday: 1, label: "월요일", total: 2 },
        { weekday: 0, label: "일요일", total: 5 },
      ]),
    ).toEqual([
      { name: "일요일", tick: "일", value: 5 },
      { name: "월요일", tick: "월", value: 2 },
    ]);
    const hours = hourlyColumns([{ hour: 21, count: 4 }]);
    expect(hours).toHaveLength(24);
    expect(hours[21]).toEqual({ name: "21시", tick: "21시", value: 4 });
    expect(hours[0].value).toBe(0);
  });

  it("날짜별 방문은 이레까지 요일, 그보다 길면 날짜, 더 길면 한 주씩", () => {
    const points = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        date: `2027-01-${String(i + 1).padStart(2, "0")}`,
        visitors: i,
      }));
    expect(visitorColumns({ unit: "DAY", points: points(7) })[0]).toEqual({
      name: "금요일",
      tick: "금",
      value: 0,
    });
    expect(visitorColumns({ unit: "DAY", points: points(8) })[7]).toEqual({
      name: "1월 8일",
      tick: "1.8",
      value: 7,
    });
    expect(visitorColumns({ unit: "WEEK", points: points(3) })[2]).toEqual({
      name: "1월 3일부터 한 주",
      tick: "1.3",
      value: 2,
    });
  });
});

describe("어디서 왔는지", () => {
  const sources = (
    ...rows: [VisitorOverviewResponseDto["sources"][number]["source"], number][]
  ): VisitorOverviewResponseDto["sources"] =>
    rows.map(([source, visitors]) => ({ source, visitors }));

  it("가장 많이 온 곳을 말한다", () => {
    expect(topSourceText(sources(["LINK", 3], ["HOME", 1]))).toBe("보낸 링크로 가장 많이 왔어요");
    expect(topSourceText(sources(["SAVED", 3], ["HOME", 1]))).toBe(
      "찜·최근 본 케이크에서 가장 많이 왔어요",
    );
  });

  it("같은 수이거나 그 밖이 가장 많으면 말하지 않는다", () => {
    expect(topSourceText(sources(["LINK", 2], ["HOME", 2]))).toBeNull();
    expect(topSourceText(sources(["LINK", 1], ["OTHER", 2]))).toBeNull();
    expect(topSourceText(sources(["LINK", 0], ["OTHER", 0]))).toBeNull();
  });

  it("막대에는 서버가 준 순서 그대로", () => {
    expect(sourceBars(sources(["MAP", 2], ["OTHER", 5]))).toEqual([
      { key: "MAP", label: "Picake 지도", value: 2 },
      { key: "OTHER", label: "그 밖", value: 5 },
    ]);
  });
});

describe("며칠 전에 예약하는지", () => {
  it("가장 많은 날을 말한다", () => {
    expect(leadDayText([0, 1, 3, 10, 2, 2, 1, 2])).toBe("픽업 3일 전 예약이 가장 많아요");
    expect(leadDayText([4, 1, 0, 0, 0, 0, 0, 0])).toBe("당일 예약이 가장 많아요");
    expect(leadDayText([0, 0, 0, 0, 0, 0, 0, 1])).toBe("픽업 7일 이상 전 예약이 가장 많아요");
    expect(leadDayText([0, 0, 0, 0, 0, 0, 0, 0])).toBe("픽업 며칠 전에 예약했는지");
  });
  it("막대 여덟 칸 이름", () => {
    expect(leadDayColumns([0, 0, 0, 0, 0, 0, 0, 0]).map((column) => column.tick)).toEqual([
      "당일",
      "1일",
      "2일",
      "3일",
      "4일",
      "5일",
      "6일",
      "7일+",
    ]);
  });
});

describe("취소한 이유", () => {
  it("있는 것만 많은 순으로, 하나도 없으면 흔한 두 가지를 0건으로", () => {
    expect(cancelText({ customer: 1, unpaid: 2, seller: 0, unconfirmed: 0 })).toBe(
      "입금 안 됨 2건 · 손님이 취소 1건",
    );
    expect(cancelText({ customer: 0, unpaid: 0, seller: 0, unconfirmed: 0 })).toBe(
      "손님이 취소 0건 · 입금 안 됨 0건",
    );
  });
  it("막대는 네 가지 모두", () => {
    expect(cancelBars({ customer: 0, unpaid: 0, seller: 1, unconfirmed: 0 })).toEqual([
      { key: "seller", label: "스토어에서 취소", value: 1 },
      { key: "customer", label: "손님이 취소", value: 0 },
      { key: "unpaid", label: "입금 안 됨", value: 0 },
      { key: "unconfirmed", label: "예약 확인 안 됨", value: 0 },
    ]);
  });
});

describe("유행 탭 날짜", () => {
  it("그 주를 몇 월 몇째 주로. 달이 걸치면 목요일이 든 달로 센다", () => {
    expect(weekOfMonthLabel("2027-02-01")).toBe("2월 첫째 주");
    expect(weekOfMonthLabel("2027-02-08")).toBe("2월 둘째 주");
    // 3월 29일(월) ~ 4월 4일(일): 목요일이 4월 1일
    expect(weekOfMonthLabel("2027-03-29")).toBe("4월 첫째 주");
    // 4월 26일(월) ~ 5월 2일(일): 목요일이 4월 29일
    expect(weekOfMonthLabel("2027-04-26")).toBe("4월 다섯째 주");
    expect(weekOfMonthLabel("2026-12-28")).toBe("12월 다섯째 주");
    expect(weekOfMonthLabel("2027-01-04")).toBe("1월 첫째 주");
  });
  it("순위를 매긴 날", () => {
    expect(trendBasisLabel("2027-01-01")).toBe("1.1 기준");
    expect(trendBasisLabel("2026-12-31")).toBe("12.31 기준");
  });
});
