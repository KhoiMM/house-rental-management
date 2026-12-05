import { describe, expect, it } from "vitest";
import {
  mapGeminiOcrToHouses,
  mapOcrHouseName,
  normalizeElectricCost,
  normalizeGeminiOcrJson,
} from "./gemini";

describe("normalizeGeminiOcrJson", () => {
  it("parses a valid OCR response", () => {
    const response = normalizeGeminiOcrJson({
      ok: true,
      period: "11/2026",
      houses: [{
        houseId: "House 1",
        houseName: "Linh",
        elecCost: 495000,
        newWater: 219,
      }],
    });

    expect(response.houses[0].houseName).toBe("Linh");
  });

  it("rejects an invalid period", () => {
    expect(() => normalizeGeminiOcrJson({
      ok: true,
      period: "2026",
      houses: [],
    })).toThrow();
  });

  it("normalizes Vietnamese electric cost text", () => {
    expect(normalizeElectricCost("495.000")).toBe(495000);
    expect(normalizeElectricCost("495,000 đ")).toBe(495000);
  });

  it("maps OCR aliases without accents", () => {
    const houses = [{
      houseId: "House 1" as const,
      houseName: "Linh",
      baseRent: 3000000,
      waterUnitPrice: 15000,
      aliases: ["Nha Lan"],
      lastPeriod: "10/2026",
      lastNewWater: 200,
    }];

    expect(mapOcrHouseName("Khong ton tai", houses)).toBeUndefined();
    expect(mapOcrHouseName("nhà lan", houses)).toBe("House 1");
  });

  it("marks missing houses and fields instead of guessing", () => {
    const houses = Array.from({ length: 8 }, (_, index) => ({
      houseId: `House ${index + 1}` as `House ${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`,
      houseName: `House ${index + 1}`,
      baseRent: 3000000,
      waterUnitPrice: 15000,
      aliases: [],
      lastPeriod: "10/2026",
      lastNewWater: 200,
    }));

    const result = mapGeminiOcrToHouses({
      houses: [{
        houseName: "House 1",
        elecCost: "495.000",
        newWater: 219,
      }],
    }, "11/2026", houses);

    expect(result.houses).toHaveLength(8);
    expect(result.missingHouseIds).toContain("House 2");
    expect(result.houses.find((house) => house.houseId === "House 2")).toMatchObject({
      lowConfidence: true,
      missingFields: ["elecCost", "newWater"],
    });
  });
});
