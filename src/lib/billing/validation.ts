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
