import { describe, expect, it } from "vitest";
import { shouldCountView, viewsText } from "./property-views";

describe("property views", () => {
  it("counts a listing once a day per browser", () => {
    expect(shouldCountView(null, "2026-12-30")).toBe(true);
    expect(shouldCountView("2026-12-30", "2026-12-30")).toBe(false);
    expect(shouldCountView("2026-12-29", "2026-12-30")).toBe(true);
  });

  it("writes the count in plain words", () => {
    expect(viewsText(undefined)).toBe("0 views");
    expect(viewsText(1)).toBe("1 view");
    expect(viewsText(1520)).toBe("1,520 views");
  });
});
