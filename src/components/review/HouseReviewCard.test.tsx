import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HouseReviewCard } from "./HouseReviewCard";

describe("HouseReviewCard", () => {
  it("renders a house card", () => {
    render(<HouseReviewCard />);
    expect(screen.getByLabelText("Thẻ xem lại căn nhà")).toBeInTheDocument();
  });

  it("shows fixed house data and editable billing values in a two-column form", () => {
    render(
      <HouseReviewCard
        house={{
          houseId: "House 1",
          houseName: "Linh",
          period: "11/2026",
          baseRent: 3000000,
          elecCost: 0,
          oldWater: 0,
          newWater: 0,
          waterUnitPrice: 15000,
          waterUsed: 0,
          waterCost: 0,
          totalCost: 3000000,
        }}
      />,
    );

    const formGrid = screen.getByLabelText("Tiền nhà Linh").closest("label")?.parentElement;

    expect(formGrid).toHaveClass("grid-cols-2");
    expect(formGrid).not.toHaveClass("sm:grid-cols-2");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    const fields = screen.getAllByRole("spinbutton");
    expect(fields.map((field) => field.getAttribute("aria-label"))).toEqual([
      "Tiền nhà Linh",
      "Tiền điện Linh",
      "Số nước cũ Linh",
      "Số nước mới Linh",
    ]);
    expect(screen.getByLabelText("Tiền nhà Linh")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Số nước cũ Linh")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Số nước mới Linh")).not.toHaveAttribute("readonly");
    expect(screen.getByText("0 đ")).toHaveClass("text-slate-900");
  });
});
