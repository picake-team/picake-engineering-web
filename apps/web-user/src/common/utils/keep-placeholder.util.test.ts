import type { UseQueryResult } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { keepPlaceholder } from "./keep-placeholder.util";

const result = (over: object) =>
  ({
    data: undefined,
    isError: false,
    isPlaceholderData: false,
    error: null,
    ...over,
  }) as unknown as UseQueryResult<string>;

describe("keepPlaceholder", () => {
  it("끊기거나 서버 오류·요청이 많아 막힘이면 미리 받은 값을 그대로 보이고 오류로 치지 않는다", () => {
    for (const error of [
      { code: "ERR_NETWORK" },
      { response: { status: 502 } },
      { response: { status: 429 } },
    ])
      expect(keepPlaceholder(result({ isError: true, error }), "미리")).toMatchObject({
        data: "미리",
        isError: false,
        isPlaceholderData: true,
      });
  });

  it("지우거나 숨긴 상품(404)이면 오류 화면으로 둔다", () => {
    const query = result({ isError: true, error: { response: { status: 404 } } });
    expect(keepPlaceholder(query, "미리")).toBe(query);
  });

  it("미리 받은 값이 없거나 새로 받은 값이 있으면 손대지 않는다", () => {
    const failed = result({ isError: true, error: { code: "ERR_NETWORK" } });
    expect(keepPlaceholder(failed, undefined)).toBe(failed);
    const fresh = result({ data: "새로", isError: true });
    expect(keepPlaceholder(fresh, "미리")).toBe(fresh);
  });
});
