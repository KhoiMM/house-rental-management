import { describe, expect, it } from "vitest";
import { billingSaveRequestSchema, periodSchema } from "./validation";

describe("billing validation", () => {
  it("accepts a valid period", () => {
    expect(periodSchema.parse("11/2026")).toBe("11/2026");
  });

  it("rejects invalid periods", () => {
    expect(() => periodSchema.parse("2026-11")).toThrow();
  });

  it("requires exactly eight house records", () => {
    expect(() => billingSaveRequestSchema.parse({ period: "11/2026", houses: [] })).toThrow();
  });
});
