import type { BillingSaveRequest } from "@/lib/types/billing";

export function toAppsScriptPayload(request: BillingSaveRequest) {
  return {
    period: request.period,
    houses: request.houses.map((house) => ({
      houseId: house.houseId,
      houseName: house.houseName,
      baseRent: house.baseRent,
      elecCost: house.elecCost,
      oldWater: house.oldWater,
      newWater: house.newWater,
      waterUsed: house.waterUsed,
      waterUnitPrice: house.waterUnitPrice,
      waterCost: house.waterCost,
      totalCost: house.totalCost,
    })),
  };
}
