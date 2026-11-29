import { describe, expect, it } from "vitest";
import { calculateBilling } from "./billing";

describe("calculateBilling", () => {
  it("calculates water and total costs", () => {
    const result = calculateBilling({
      houseId: "House 1",
      houseName: "Linh",
      baseRent: 3000000,
      elecCost: 495000,
      oldWater: 208,
      newWater: 219,
      waterUnitPrice: 15000,
    }, "11/2026");

    expect(result.waterUsed).toBe(11);
    expect(result.waterCost).toBe(165000);
    expect(result.totalCost).toBe(3660000);
  });
});
