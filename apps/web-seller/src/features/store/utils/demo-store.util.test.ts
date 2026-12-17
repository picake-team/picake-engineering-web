import { describe, expect, it } from "vitest";
import {
  hasOnlyDemoStores,
  isStoreMissing,
} from "@/apps/web-seller/features/store/utils/demo-store.util";

describe("hasOnlyDemoStores", () => {
  it("예시 스토어뿐이면 true", () => {
    expect(hasOnlyDemoStores([{ id: "d", isDemo: true }])).toBe(true);
  });
  it("진짜 스토어가 하나라도 있거나 스토어가 없으면 false", () => {
    expect(
      hasOnlyDemoStores([
        { id: "d", isDemo: true },
        { id: "s", isDemo: false },
      ]),
    ).toBe(false);
    expect(hasOnlyDemoStores([{ id: "s" }])).toBe(false);
    expect(hasOnlyDemoStores([])).toBe(false);
  });
});

describe("isStoreMissing", () => {
  const loaded = { isSuccess: true, isFetching: false, hasNextPage: false };

  it("다 받은 목록에 주소의 스토어가 없으면 true(지운 예시 스토어로 뒤로 가기)", () => {
    expect(isStoreMissing({ ...loaded, storeId: "demo", stores: [{ id: "real" }] })).toBe(true);
  });
  it("목록에 있으면 false", () => {
    expect(isStoreMissing({ ...loaded, storeId: "real", stores: [{ id: "real" }] })).toBe(false);
  });
  it("받는 중·다음 쪽이 남음·실패·스토어 없는 주소면 정하지 않는다", () => {
    const stores = [{ id: "real" }];
    expect(isStoreMissing({ ...loaded, isFetching: true, storeId: "new", stores })).toBe(false);
    expect(isStoreMissing({ ...loaded, hasNextPage: true, storeId: "new", stores })).toBe(false);
    expect(isStoreMissing({ ...loaded, isSuccess: false, storeId: "new", stores })).toBe(false);
    expect(isStoreMissing({ ...loaded, storeId: undefined, stores })).toBe(false);
  });
});
