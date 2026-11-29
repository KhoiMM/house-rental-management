import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HouseReviewCard } from "./HouseReviewCard";

describe("HouseReviewCard", () => {
  it("renders a house card", () => {
    render(<HouseReviewCard />);
    expect(screen.getByLabelText("Thẻ xem lại căn nhà")).toBeInTheDocument();
  });
});
