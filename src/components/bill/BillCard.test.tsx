import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { HouseBillingResult } from "@/lib/types/billing";
import { BillCard } from "./BillCard";

const house: HouseBillingResult = {
  houseId: "House 1",
  houseName: "Nhà Linh",
  period: "11/2026",
  baseRent: 3000000,
  elecCost: 495000,
  oldWater: 208,
  newWater: 219,
  waterUsed: 11,
  waterUnitPrice: 15000,
  waterCost: 165000,
  totalCost: 3660000,
};

describe("BillCard", () => {
  it("renders all billing details and the total for its period", () => {
    render(<BillCard house={house} period="11/2026" />);

    expect(screen.getByRole("article", { name: "Thẻ hóa đơn Nhà Linh" })).toBeInTheDocument();
    expect(screen.getByText("11/2026")).toBeInTheDocument();
    expect(screen.getByText("Tiền nhà").nextElementSibling).toHaveTextContent("3.000.000 đ");
    expect(screen.getByText("Tiền điện").nextElementSibling).toHaveTextContent("495.000 đ");
    expect(screen.getByText("Nước cũ").nextElementSibling).toHaveTextContent("208");
    expect(screen.getByText("Nước mới").nextElementSibling).toHaveTextContent("219");
    expect(screen.getByText("Nước sử dụng").nextElementSibling).toHaveTextContent("11 m³");
    expect(screen.getByText("Tiền nước").nextElementSibling).toHaveTextContent("165.000 đ");
    expect(screen.getByText("Tổng cộng").nextElementSibling).toHaveTextContent("3.660.000 đ");
  });
});
