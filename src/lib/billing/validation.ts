import { z } from "zod";
import { HOUSE_IDS } from "@/lib/types/billing";

export const periodSchema = z.string().regex(/^(0[1-9]|1[0-2])\/\d{4}$/, "Period must use MM/YYYY");
export const houseIdSchema = z.enum(HOUSE_IDS);

export const houseConfigSchema = z.object({
  houseId: houseIdSchema,
  houseName: z.string().trim().min(1),
  baseRent: z.number().finite().nonnegative(),
  waterUnitPrice: z.number().finite().nonnegative(),
  aliasNames: z.array(z.string()),
});

export const houseBillingInputSchema = z.object({
  houseId: houseIdSchema,
  houseName: z.string().trim().min(1),
  baseRent: z.number().finite().nonnegative(),
  elecCost: z.number().finite().nonnegative(),
  oldWater: z.number().finite().nonnegative(),
  newWater: z.number().finite().nonnegative(),
  waterUnitPrice: z.number().finite().nonnegative(),
});

export const billingSaveRequestSchema = z.object({
  period: periodSchema,
  houses: z.array(houseBillingInputSchema.extend({
    period: periodSchema,
    waterUsed: z.number().finite(),
    waterCost: z.number().finite().nonnegative(),
    totalCost: z.number().finite().nonnegative(),
  })).length(8),
}).superRefine((request, context) => {
  const houseIds = new Set<string>();

  request.houses.forEach((house, index) => {
    if (houseIds.has(house.houseId)) {
      context.addIssue({
        code: "custom",
        path: ["houses", index, "houseId"],
        message: "Each house must appear exactly once.",
      });
    }
    houseIds.add(house.houseId);

    if (house.period !== request.period) {
      context.addIssue({
        code: "custom",
        path: ["houses", index, "period"],
        message: "House period must match the billing period.",
      });
    }

    const expectedWaterUsed = house.newWater - house.oldWater;
    const expectedWaterCost = expectedWaterUsed * house.waterUnitPrice;
    const expectedTotalCost = house.baseRent + house.elecCost + expectedWaterCost;
    const matches = (actual: number, expected: number) =>
      Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-9;

    if (!matches(house.waterUsed, expectedWaterUsed)) {
      context.addIssue({
        code: "custom",
        path: ["houses", index, "waterUsed"],
        message: "Water usage does not match the meter readings.",
      });
    }
    if (!matches(house.waterCost, expectedWaterCost)) {
      context.addIssue({
        code: "custom",
        path: ["houses", index, "waterCost"],
        message: "Water cost does not match usage and unit price.",
      });
    }
    if (!matches(house.totalCost, expectedTotalCost)) {
      context.addIssue({
        code: "custom",
        path: ["houses", index, "totalCost"],
        message: "Total cost does not match the billing amounts.",
      });
    }
  });
});

export const ocrHouseDraftSchema = z.object({
  houseId: houseIdSchema,
  houseName: z.string().trim().min(1),
  elecCost: z.number().finite().nonnegative(),
  newWater: z.number().finite().nonnegative(),
  lowConfidence: z.boolean().optional(),
  missingFields: z.array(z.string()).optional(),
});

export const ocrResponseSchema = z.object({
  ok: z.literal(true),
  period: periodSchema,
  houses: z.array(ocrHouseDraftSchema),
  missingHouseIds: z.array(houseIdSchema).optional(),
});

export type HouseFieldErrors = Partial<
  Record<"houseId" | "houseName" | "elecCost" | "oldWater" | "newWater" | "waterReset", string>
>;

export function validateHouseBilling(
  house: {
    houseId: string;
    houseName: string;
    elecCost: number | null;
    oldWater: number | null;
    newWater: number | null;
  },
  meterResetConfirmed = false,
): HouseFieldErrors {
  const errors: HouseFieldErrors = {};

  if (!houseIdSchema.safeParse(house.houseId).success) {
    errors.houseId = "Vui lòng chọn căn nhà hợp lệ.";
  }
  if (!house.houseName.trim()) {
    errors.houseName = "Tên căn nhà không được để trống.";
  }
  if (house.elecCost === null || !Number.isFinite(house.elecCost) || house.elecCost < 0) {
    errors.elecCost = "Tiền điện phải là số không âm.";
  }
  if (house.oldWater === null || !Number.isFinite(house.oldWater) || house.oldWater < 0) {
    errors.oldWater = "Nước cũ phải là số không âm.";
  }
  if (house.newWater === null || !Number.isFinite(house.newWater) || house.newWater < 0) {
    errors.newWater = "Nước mới phải là số không âm.";
  } else if (
    house.oldWater !== null &&
    Number.isFinite(house.oldWater) &&
    house.newWater < house.oldWater &&
    !meterResetConfirmed
  ) {
    errors.waterReset = "Nước mới nhỏ hơn nước cũ. Hãy xác nhận nếu đã thay đồng hồ.";
  }

  return errors;
}
