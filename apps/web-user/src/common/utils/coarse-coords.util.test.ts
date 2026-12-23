import { describe, expect, it } from "vitest";
import { coarseCoord } from "./coarse-coords.util";

describe("coarseCoord", () => {
  it("소수 셋째 자리까지만(약 100m)", () => {
    expect(coarseCoord(37.5446821)).toBe(37.545);
    expect(coarseCoord(127.0559912)).toBe(127.056);
    expect(coarseCoord(-33.8688197)).toBe(-33.869);
  });
});
