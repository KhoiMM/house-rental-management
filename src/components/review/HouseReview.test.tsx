import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HouseReview } from "./HouseReview";

describe("HouseReview", () => {
  it("renders an empty review section", () => {
    render(<HouseReview />);
    expect(screen.getByLabelText("Xem lại dữ liệu nhà")).toBeInTheDocument();
  });

  it("shows the period as read-only text", () => {
    render(<HouseReview period="11/2026" />);

    expect(screen.getByLabelText("Kỳ tính tiền")).toHaveTextContent("11/2026");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
