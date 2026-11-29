import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BillCard } from "./BillCard";

describe("BillCard", () => {
  it("renders a bill card", () => {
    render(<BillCard />);
    expect(screen.getByLabelText("Thẻ hóa đơn")).toBeInTheDocument();
  });
});
