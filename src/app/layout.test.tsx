import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "--font-geist-sans" }),
  Geist_Mono: () => ({ variable: "--font-geist-mono" }),
}));

import { metadata, viewport } from "./layout";

describe("Root layout metadata", () => {
  it("defines the app manifest and mobile viewport", () => {
    expect(metadata.manifest).toBe("/manifest.webmanifest");
    expect(viewport.width).toBe("device-width");
  });
});
