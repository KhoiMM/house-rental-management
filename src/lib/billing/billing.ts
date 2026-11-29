import type { HouseBillingInput, HouseBillingResult } from "@/lib/types/billing";

export function calculateBilling(input: HouseBillingInput, period: string): HouseBillingResult {
  const waterUsed = input.newWater - input.oldWater;
  const waterCost = waterUsed * input.waterUnitPrice;

  return {
    ...input,
    period,
    waterUsed,
    waterCost,
    totalCost: input.baseRent + input.elecCost + waterCost,
  };
}
