import { describe, expect, it } from "vitest";

import { sellerNotificationPath } from "@/apps/web-seller/features/notification/utils/notification-path.util";

describe("sellerNotificationPath", () => {
  const createdAt = "2027-01-18T01:00:00.000Z"; // 월요일 10시(한국)

  it("주문 알림은 주문 상세, 스토어 안내(정산 계좌가 바뀜)는 스토어 정보 수정", () => {
    expect(
      sellerNotificationPath({ storeId: "s1", orderId: "o1", category: "ORDER", createdAt }),
    ).toBe("/stores/s1/orders/o1");
    expect(
      sellerNotificationPath({ storeId: "s1", orderId: null, category: "STORE", createdAt }),
    ).toBe("/stores/s1/edit");
  });

  it("주간 통계는 며칠 뒤에 눌러도 알림이 온 주의 바로 앞 주(월~일)를 연다", () => {
    expect(
      sellerNotificationPath({ storeId: "s1", orderId: null, category: "STATISTICS", createdAt }),
    ).toBe("/stores/s1/statistics/orders?tab=visitors&start=2027-01-11&end=2027-01-17");
  });

  it("옛 서버(category 없음)는 orderId가 있으면 주문 알림", () => {
    expect(sellerNotificationPath({ storeId: "s1", orderId: "o1", createdAt })).toBe(
      "/stores/s1/orders/o1",
    );
  });
});
