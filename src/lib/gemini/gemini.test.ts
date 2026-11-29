import { describe, expect, it } from "vitest";
import { normalizeGeminiOcrJson } from "./gemini";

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
});
