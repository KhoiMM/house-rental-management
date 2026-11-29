import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SelectImage } from "./SelectImage";

describe("SelectImage", () => {
  it("allows a PNG file to be selected", () => {
    const onImageSelected = vi.fn();
    render(<SelectImage onImageSelected={onImageSelected} />);
    const input = screen.getByLabelText("Chọn ảnh sổ tay");
    const file = new File(["image"], "notebook.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [file] } });
    expect(onImageSelected).toHaveBeenCalledWith(file);
  });
});
