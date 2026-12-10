import { describe, expect, it } from "vitest";
import { bestTextColor, contrastRatio, isLargeText, meetsAA, parseColor } from "../../src/accessibility/contrast";
import { correctionMatrix, feColorMatrixValues } from "../../src/accessibility/cvd";

describe("WCAG contrast", () => {
  it("computes the reference ratios", () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 1);
    expect(contrastRatio([255, 255, 255], [255, 255, 255])).toBeCloseTo(1, 5);
    // #777 on white is the classic just-below-AA example (≈4.48:1).
    expect(contrastRatio([119, 119, 119], [255, 255, 255])).toBeCloseTo(4.48, 1);
  });
  it("applies AA thresholds for normal and large text", () => {
    expect(meetsAA(4.48, false)).toBe(false);
    expect(meetsAA(4.48, true)).toBe(true);
    expect(isLargeText(24, 400)).toBe(true);
    expect(isLargeText(19, 700)).toBe(true);
    expect(isLargeText(19, 400)).toBe(false);
  });
  it("parses computed colours", () => {
    expect(parseColor("rgb(1, 2, 3)")).toEqual([1, 2, 3, 1]);
    expect(parseColor("rgba(1, 2, 3, 0.5)")).toEqual([1, 2, 3, 0.5]);
    expect(parseColor("rgb(1 2 3 / 50%)")).toEqual([1, 2, 3, 0.5]);
    expect(parseColor("#fff")).toEqual([255, 255, 255, 1]);
  });
  it("picks a readable text colour", () => {
    expect(bestTextColor([250, 250, 250])).toBe("dark");
    expect(bestTextColor([20, 20, 60])).toBe("light");
  });
});

describe("CVD correction", () => {
  it("produces a 20-value feColorMatrix with an unchanged alpha row", () => {
    const values = feColorMatrixValues("protanopia").split(" ").map(Number);
    expect(values).toHaveLength(20);
    expect(values.slice(15)).toEqual([0, 0, 0, 1, 0]);
  });
  it("keeps greys (approximately) grey", () => {
    for (const type of ["protanopia", "deuteranopia", "tritanopia"] as const) {
      const m = correctionMatrix(type);
      for (const row of m) expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 1);
    }
  });
});
