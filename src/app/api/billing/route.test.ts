import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

describe("POST /api/billing", () => {
  it("rejects an empty house list", async () => {
    const request = new NextRequest("http://localhost/api/billing", {
      method: "POST",
      body: JSON.stringify({ period: "11/2026", houses: [] }),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
  });
});
