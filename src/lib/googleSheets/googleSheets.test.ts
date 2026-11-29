import { describe, expect, it } from "vitest";
import { toAppsScriptPayload } from "./googleSheets";

describe("toAppsScriptPayload", () => {
  it("uses camel case field names", () => {
    const payload = toAppsScriptPayload({
      period: "11/2026",
      houses: [],
    });
    expect(payload.period).toBe("11/2026");
  });
});
