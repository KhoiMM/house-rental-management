export const HOUSE_IDS = [
  "House 1",
  "House 2",
  "House 3",
  "House 4",
  "House 5",
  "House 6",
  "House 7",
  "House 8",
] as const;

export type HouseId = (typeof HOUSE_IDS)[number];

export interface HouseConfig {
  houseId: HouseId;
  houseName: string;
  baseRent: number;
  waterUnitPrice: number;
  aliasNames: string[];
}

export interface HouseBillingInput {
  houseId: HouseId;
  houseName: string;
  baseRent: number;
  elecCost: number;
  oldWater: number;
  newWater: number;
  waterUnitPrice: number;
}

export interface HouseBillingResult extends HouseBillingInput {
  period: string;
  waterUsed: number;
  waterCost: number;
  totalCost: number;
}

export interface BillingSaveRequest {
  period: string;
  houses: HouseBillingResult[];
}

export interface BillingSaveError {
  houseId?: HouseId;
  code?: string;
  message: string;
}

export interface BillingSaveResponse {
  ok: boolean;
  savedCount: number;
  updatedPeriod: string;
  errors: BillingSaveError[];
}

export interface SheetsHouseConfig {
  houseId: HouseId;
  houseName: string;
  baseRent: number;
  waterUnitPrice: number;
  aliases: string[];
  lastPeriod: string;
  lastNewWater: number;
}

export interface SheetsConfigResponse {
  ok: boolean;
  waterUnitPrice: number;
  houses: SheetsHouseConfig[];
}
