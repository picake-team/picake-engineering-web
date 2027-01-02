import { describe, expect, it } from "vitest";
import { cancelTimingText, getRefundBasis } from "./refund-basis.util";

describe("getRefundBasis — 환불 금액을 무엇으로 정하나(손님 화면과 같은 기준)", () => {
  it("가게가 취소했으면 전액", () => {
    expect(getRefundBasis({ sellerCancelRefundPendingReason: "재료 소진" })).toBe("store-cancel");
    expect(getRefundBasis({ sellerCancelReason: "가게 사정 (휴무)" })).toBe("store-cancel");
    // 마감으로 취소된 뒤 가게 사유까지 남았으면 가게 취소가 먼저
    expect(
      getRefundBasis({
        sellerCancelRefundPendingReason: "재료 소진",
        paymentPendingExpiredAt: "2027-01-01T00:00:00.000Z",
      }),
    ).toBe("store-cancel");
  });

  it("입금 마감으로 취소된 뒤 입금이 확인됐으면 전액", () => {
    expect(getRefundBasis({ paymentPendingExpiredAt: "2027-01-01T00:00:00.000Z" })).toBe(
      "payment-expired",
    );
  });

  it("손님이 요청한 환불은 가게 규정대로", () => {
    expect(getRefundBasis({})).toBe("store-rules");
    expect(
      getRefundBasis({
        sellerCancelReason: null,
        sellerCancelRefundPendingReason: null,
        paymentPendingExpiredAt: null,
      }),
    ).toBe("store-rules");
  });
});

describe("cancelTimingText — 픽업 며칠 전에 취소했나", () => {
  // 한국 2027-01-10(일) 14:00 픽업
  const pickupDate = new Date("2027-01-10T05:00:00.000Z");

  it("시각이 아니라 한국 날짜로 센다", () => {
    // 한국 1월 5일 00:10 (UTC로는 1월 4일)
    expect(cancelTimingText({ pickupDate, canceledAt: "2027-01-04T15:10:00.000Z" })).toBe(
      "픽업 5일 전에 취소했어요",
    );
    // 한국 1월 9일 23:50 — 14시간 전이지만 하루 전
    expect(cancelTimingText({ pickupDate, canceledAt: "2027-01-09T14:50:00.000Z" })).toBe(
      "픽업 1일 전에 취소했어요",
    );
  });

  it("당일과 지난 뒤", () => {
    expect(cancelTimingText({ pickupDate, canceledAt: "2027-01-09T15:00:00.000Z" })).toBe(
      "픽업 당일에 취소했어요",
    );
    expect(cancelTimingText({ pickupDate, canceledAt: "2027-01-10T16:00:00.000Z" })).toBe(
      "픽업 날이 지난 뒤 취소했어요",
    );
  });

  it("취소한 때가 남지 않은 예전 예약은 말하지 않는다", () => {
    expect(cancelTimingText({ pickupDate, canceledAt: null })).toBeNull();
    expect(cancelTimingText({ pickupDate })).toBeNull();
  });
});
