import { afterEach, describe, expect, it, vi } from "vitest";
import { getSheetsConfig, saveBillingToSheets, toAppsScriptPayload, validateSheetsConfig } from "./googleSheets";
import { HOUSE_IDS } from "@/lib/types/billing";

describe("toAppsScriptPayload", () => {
  it("uses camel case field names", () => {
    const payload = toAppsScriptPayload({
      period: "11/2026",
      houses: [],
    });
    expect(payload.period).toBe("11/2026");
  });
});

describe("Google Sheets bridge", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("validates and returns the eight-house config", () => {
    const houses = Array.from({ length: 8 }, (_, index) => ({
      houseId: `House ${index + 1}`,
      houseName: `House ${index + 1}`,
      baseRent: 3000000,
      waterUnitPrice: 15000,
      aliases: [],
      lastPeriod: "10/2026",
      lastNewWater: 200 + index,
    }));

    expect(validateSheetsConfig({
      ok: true,
      waterUnitPrice: 15000,
      houses,
    }).houses).toHaveLength(8);
  });

  it("fetches config through the server-only web app URL", async () => {
    vi.stubEnv("SHEETS_WEBAPP_URL", "https://script.google.com/test");
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      ok: true,
      waterUnitPrice: 15000,
      houses: Array.from({ length: 8 }, (_, index) => ({
        houseId: `House ${index + 1}`,
        houseName: `House ${index + 1}`,
        baseRent: 3000000,
        waterUnitPrice: 15000,
        aliases: [],
        lastPeriod: "10/2026",
        lastNewWater: 200,
      })),
    }), { status: 200 }));

    const result = await getSheetsConfig(fetcher);
    expect(result.houses).toHaveLength(8);
    expect(fetcher).toHaveBeenCalledWith(
      "https://script.google.com/test",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("rejects mismatched deployment ID and web app URL", async () => {
    vi.stubEnv("SHEETS_WEBAPP_URL", "https://script.google.com/macros/s/deployment-a/exec");
    vi.stubEnv("SHEETS_DEPLOYMENT_ID", "deployment-b");

    await expect(getSheetsConfig()).rejects.toThrow();
  });

  it("posts an exactly eight-house save payload", async () => {
    vi.stubEnv("SHEETS_WEBAPP_URL", "https://script.google.com/test");
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      ok: true,
      savedCount: 8,
      updatedPeriod: "11/2026",
      errors: [],
    }), { status: 200 }));
    const houses = HOUSE_IDS.map((houseId, index) => ({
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
    }));

    const result = await saveBillingToSheets({ period: "11/2026", houses }, fetcher);
    expect(result.savedCount).toBe(8);
    expect(fetcher).toHaveBeenCalledWith(
      "https://script.google.com/test",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
