import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { getSheetsConfig } from "@/lib/googleSheets/googleSheets";

vi.mock("@/lib/googleSheets/googleSheets", () => ({
  getSheetsConfig: vi.fn(),
}));

describe("GET /api/config", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns the validated sheet config", async () => {
    vi.mocked(getSheetsConfig).mockResolvedValue({
      ok: true,
      waterUnitPrice: 15000,
      houses: [],
    });

    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, waterUnitPrice: 15000 });
  });

  it("reports upstream failures as a gateway error", async () => {
    vi.mocked(getSheetsConfig).mockRejectedValue(new Error("Apps Script is unavailable"));

    const response = await GET();
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      ok: false,
      errors: [{ message: "Apps Script is unavailable" }],
    });
  });
});
