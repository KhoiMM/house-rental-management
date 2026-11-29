import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HouseReview } from "./HouseReview";

describe("HouseReview", () => {
  it("renders an empty review section", () => {
    render(<HouseReview />);
    expect(screen.getByLabelText("Xem lại dữ liệu nhà")).toBeInTheDocument();
  });
});
