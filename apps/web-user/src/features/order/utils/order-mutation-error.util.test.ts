import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it, vi } from "vitest";
import type { QueryClient } from "@tanstack/react-query";
import {
  isStaleOrderError,
  refetchOrdersIfStale,
} from "@/apps/web-user/features/order/utils/order-mutation-error.util";

function httpError(status: number): AxiosError {
  return new AxiosError("fail", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: {},
  });
}

describe("주문 동작이 막히면 다시 읽기(낡은 화면)", () => {
  it("400·409만 낡은 화면으로 본다", () => {
    expect(isStaleOrderError(httpError(400))).toBe(true);
    expect(isStaleOrderError(httpError(409))).toBe(true);
    for (const status of [401, 403, 404, 429, 500]) {
      expect(isStaleOrderError(httpError(status))).toBe(false);
    }
    // 연결 실패(응답 없음)·axios가 아닌 오류
    expect(isStaleOrderError(new AxiosError("Network Error", "ERR_NETWORK"))).toBe(false);
    expect(isStaleOrderError(new Error("x"))).toBe(false);
  });

  it("막혔을 때만 주문 쿼리 전체를 무효화한다", () => {
    const invalidateQueries = vi.fn().mockResolvedValue(undefined);
    const client = { invalidateQueries } as unknown as QueryClient;
    refetchOrdersIfStale(client, httpError(500));
    expect(invalidateQueries).not.toHaveBeenCalled();
    refetchOrdersIfStale(client, httpError(400));
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["orders"] });
  });
});
