import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./page";
import { HOUSE_IDS } from "@/lib/types/billing";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("Home", () => {
  it("renders the app title", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { name: "Quản lý tiền nhà" })).toBeInTheDocument();
  });

  it("shows readable history text with a month-year period", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        waterUnitPrice: 15000,
        houses: HOUSE_IDS.map((houseId, index) => ({
          houseId,
          houseName: `Nhà ${index + 1}`,
          baseRent: 3000000,
          waterUnitPrice: 15000,
          aliases: [],
          lastPeriod: "Sun Nov 01 2026 00:00:00 GMT+0700 (Indochina Time)",
          lastNewWater: 0,
        })),
      }),
    }));

    render(<Home />);
    fireEvent.click(await screen.findByRole("button", { name: "Xem lịch sử gần nhất" }));

    const historyRows = await screen.findAllByText(
      (_, element) => element?.tagName === "P" && element.textContent?.includes("kỳ 11/2026") === true,
    );
    const historyRow = historyRows[0];
    expect(historyRow).toHaveTextContent("Nhà 1: kỳ 11/2026 — nước 0");
    expect(historyRow).toHaveClass("text-slate-900");
  });
});
