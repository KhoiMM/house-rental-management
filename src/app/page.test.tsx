import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./page";
import { HOUSE_IDS } from "@/lib/types/billing";
import { clearBillingDraft } from "@/lib/billing/draft";

function sheetsConfig() {
  return {
    ok: true,
    waterUnitPrice: 15000,
    houses: HOUSE_IDS.map((houseId, index) => ({
      houseId,
      houseName: `Nhà ${index + 1}`,
      baseRent: 3000000,
      waterUnitPrice: 15000,
      aliases: [],
      lastPeriod: "10/2026",
      lastNewWater: 200,
    })),
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  clearBillingDraft();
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

  it("shows the saved invoice summary only after all eight records are confirmed", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      if (String(input).endsWith("/api/billing")) {
        const requestBody = JSON.parse(String(init?.body)) as { period: string };
        return new Response(JSON.stringify({
          ok: true,
          savedCount: 8,
          updatedPeriod: requestBody.period,
          errors: [],
        }), { status: 200 });
      }

      return new Response(JSON.stringify(sheetsConfig()), { status: 200 });
    }));

    render(<Home />);
    fireEvent.click(await screen.findByRole("button", { name: "Lưu lịch sử" }));

    expect(await screen.findByRole("heading", { name: "Hóa đơn đã lưu" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Đã lưu đủ 8 căn nhà");
    expect(screen.getByRole("region", { name: "Danh sách hóa đơn đã lưu" })).toBeInTheDocument();
    expect(screen.getAllByText("3.000.000 đ")).toHaveLength(8);
  });

  it("stays on review and shows per-house errors after a partial save", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      if (String(input).endsWith("/api/billing")) {
        const requestBody = JSON.parse(String(init?.body)) as { period: string };
        return new Response(JSON.stringify({
          ok: false,
          savedCount: 7,
          updatedPeriod: requestBody.period,
          errors: [{ houseId: "House 8", message: "Write failed" }],
        }), { status: 502 });
      }

      return new Response(JSON.stringify(sheetsConfig()), { status: 200 });
    }));

    render(<Home />);
    fireEvent.click(await screen.findByRole("button", { name: "Lưu lịch sử" }));

    expect(await screen.findByText(/Đã ghi 7\/8 căn nhà/)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("House 8: Write failed");
    expect(screen.queryByRole("heading", { name: "Hóa đơn đã lưu" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu lịch sử" })).toBeInTheDocument();
  });
});
