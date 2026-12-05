import { describe, expect, it } from "vitest";
import { billingSaveRequestSchema, periodSchema } from "./validation";
import { HOUSE_IDS } from "@/lib/types/billing";

function validBillingRequest() {
  return {
    period: "11/2026",
    houses: HOUSE_IDS.map((houseId) => ({
      houseId,
      houseName: houseId,
      period: "11/2026",
      baseRent: 3000000,
      elecCost: 100000,
      oldWater: 200,
      newWater: 210,
      waterUsed: 10,
      waterUnitPrice: 15000,
      waterCost: 150000,
      totalCost: 3250000,
    })),
  };
}

describe("billing validation", () => {
  it("accepts a valid period", () => {
    expect(periodSchema.parse("11/2026")).toBe("11/2026");
  });

  it("rejects invalid periods", () => {
    expect(() => periodSchema.parse("2026-11")).toThrow();
  });

  it("requires exactly eight house records", () => {
    expect(() => billingSaveRequestSchema.parse({ period: "11/2026", houses: [] })).toThrow();
  });

  it("rejects duplicated house IDs, mismatched periods, and inconsistent totals", () => {
    const request = validBillingRequest();
    request.houses[1].houseId = request.houses[0].houseId;
    request.houses[2].period = "10/2026";
    request.houses[3].totalCost = 0;

    const result = billingSaveRequestSchema.safeParse(request);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.message)).toEqual(
        expect.arrayContaining([
          "Each house must appear exactly once.",
          "House period must match the billing period.",
          "Total cost does not match the billing amounts.",
        ]),
      );
    }
  });
});
