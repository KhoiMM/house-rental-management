import { describe, expect, it } from "vitest";
import { shouldIncludeBillImageNode } from "./imageExport";

describe("bill image export filter", () => {
  it("keeps text nodes and excludes export controls", () => {
    expect(shouldIncludeBillImageNode(document.createTextNode("invoice"))).toBe(true);

    const controls = document.createElement("div");
    controls.setAttribute("data-export-controls", "");
    expect(shouldIncludeBillImageNode(controls)).toBe(false);
  });
});
