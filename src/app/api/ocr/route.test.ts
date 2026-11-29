import { describe, expect, it } from "vitest";
import { POST } from "./route";

describe("POST /api/ocr", () => {
  it("rejects an unsupported image type", async () => {
    const formData = new FormData();
    formData.set("image", new File(["hello"], "note.txt", { type: "text/plain" }));
    formData.set("period", "11/2026");
    const request = {
      formData: async () => formData,
    } as Parameters<typeof POST>[0];

    const response = await POST(request);
    expect(response.status).toBe(400);
  });
});
