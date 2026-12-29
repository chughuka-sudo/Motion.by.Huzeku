import { describe, expect, it } from "vitest";
import { calculateTokenCost } from "./costs";

describe("calculateTokenCost", () => {
  it("calculates the input and output costs per million tokens", () => {
    expect(calculateTokenCost(24_500, 8_200, 0.15, 0.45)).toEqual({
      inputCostUsd: 0.003675,
      outputCostUsd: 0.00369,
      totalCostUsd: 0.007365,
      status: "known"
    });
  });

  it("keeps unknown price values as null instead of zero", () => {
    expect(calculateTokenCost(100, 50, null, 0.2)).toEqual({
      inputCostUsd: null,
      outputCostUsd: null,
      totalCostUsd: null,
      status: "unknown"
    });
  });

  it("accepts zero tokens and returns zero only when both prices are known", () => {
    expect(calculateTokenCost(0, 0, 0.1, 0.2).totalCostUsd).toBe(0);
  });

  it("rejects invalid token amounts", () => {
    expect(() => calculateTokenCost(-1, 0, 0.1, 0.2)).toThrow(RangeError);
    expect(() => calculateTokenCost(Number.NaN, 0, 0.1, 0.2)).toThrow(RangeError);
  });
});
