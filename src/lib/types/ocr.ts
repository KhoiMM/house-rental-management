import type { HouseId } from "./billing";

export interface OcrHouseDraft {
  houseId: HouseId;
  houseName: string;
  elecCost: number;
  newWater: number;
  lowConfidence?: boolean;
  missingFields?: string[];
}

export interface OcrResponse {
  ok: true;
  period: string;
  houses: OcrHouseDraft[];
  missingHouseIds?: HouseId[];
}
