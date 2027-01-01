import { describe, expect, it } from "vitest";
import { pickNewStores } from "./new-store.util";
import type { StoreInfo } from "@/apps/web-user/features/store/types/store.type";

const now = new Date("2027-01-02T00:00:00+09:00").getTime();
const store = (id: string, createdAt: string, photos = 3) =>
  ({
    id,
    createdAt: new Date(createdAt),
    productRepresentativeImages: Array.from({ length: photos }, (_, i) => ({
      productId: `${id}-${i}`,
      imageUrl: `https://x/${i}.jpg`,
    })),
  }) as unknown as StoreInfo;

describe("pickNewStores", () => {
  it("90일 안에 만든 가게만, 받은 순서 그대로", () => {
    const list = [store("a", "2027-01-01"), store("b", "2026-10-10"), store("c", "2026-09-01")];
    expect(pickNewStores(list, now).map((s) => s.id)).toEqual(["a", "b"]);
  });

  it("90일 안에 만든 가게가 없으면 가장 최근 가게 한 곳을 남긴다", () => {
    const list = [
      store("few", "2026-09-20", 2),
      store("cmsq2bbes000149x84qc07vom", "2026-09-10"),
      store("b", "2026-09-01"),
      store("c", "2026-08-01"),
    ];
    expect(pickNewStores(list, now).map((s) => s.id)).toEqual(["b"]);
  });

  it("케이크 사진이 셋보다 적으면 빼고, 확인용 가게도 뺀다", () => {
    const list = [store("few", "2027-01-01", 2), store("cmsq2bbes000149x84qc07vom", "2027-01-01")];
    expect(pickNewStores(list, now)).toEqual([]);
  });
});
