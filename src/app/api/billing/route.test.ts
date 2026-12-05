import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import { saveBillingToSheets } from "@/lib/googleSheets/googleSheets";
import { HOUSE_IDS } from "@/lib/types/billing";

vi.mock("@/lib/googleSheets/googleSheets", () => ({
  saveBillingToSheets: vi.fn(),
}));

function validRequest() {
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

describe("POST /api/billing", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects an empty house list", async () => {
    const request = new NextRequest("http://localhost/api/billing", {
      method: "POST",
      body: JSON.stringify({ period: "11/2026", houses: [] }),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
  });

  it("rejects malformed JSON without calling Sheets", async () => {
    const request = new NextRequest("http://localhost/api/billing", {
      method: "POST",
      body: "{",
      headers: { "content-type": "application/json" },
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      ok: false,
      errors: [{ code: "invalid_payload" }],
    });
    expect(saveBillingToSheets).not.toHaveBeenCalled();
  });

  it("returns success only when all eight records are saved", async () => {
    vi.mocked(saveBillingToSheets).mockResolvedValue({
      ok: true,
      savedCount: 8,
      updatedPeriod: "11/2026",
      errors: [],
    });
    const request = new NextRequest("http://localhost/api/billing", {
      method: "POST",
      body: JSON.stringify(validRequest()),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, savedCount: 8 });
  });

  it("reports partial saves as an upstream failure", async () => {
    vi.mocked(saveBillingToSheets).mockResolvedValue({
      ok: false,
      savedCount: 7,
      updatedPeriod: "11/2026",
      errors: [{ houseId: "House 8", message: "Write failed" }],
    });
    const request = new NextRequest("http://localhost/api/billing", {
      method: "POST",
      body: JSON.stringify(validRequest()),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(request);
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ ok: false, savedCount: 7 });
  });
});
