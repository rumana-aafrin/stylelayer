import { describe, expect, it } from "vitest";
import { checkSelector, isSafeClassName } from "../../src/lib/selectors";
import { compileOperations } from "../../src/transformations/operations";

describe("checkSelector", () => {
  it("accepts normal selectors, including escaped utility classes", () => {
    expect(checkSelector("aside.sidebar").ok).toBe(true);
    expect(checkSelector("#main > .md\\:flex").ok).toBe(true);
  });
  it("rejects selectors that could break out of a rule or are too broad", () => {
    for (const bad of ["a { color:red }", "a;b", "@media", "a /* x */", "", "*", "body", "html", ":root", "x".repeat(400)]) {
      expect(checkSelector(bad).ok, bad).toBe(false);
    }
  });
  it("validates class names", () => {
    expect(isSafeClassName("ed-c-button--primary")).toBe(true);
    expect(isSafeClassName("bad class")).toBe(false);
    expect(isSafeClassName("x\"onload")).toBe(false);
  });
});

describe("compileOperations", () => {
  it("compiles allowlisted operations to CSS only", () => {
    const css = compileOperations([
      { op: "hide", selector: ".ad" },
      { op: "readable", selector: "article p" },
    ]);
    expect(css).toContain(".ad { display: none !important; }");
    expect(css).toContain("article p {");
    expect(css).not.toMatch(/remove|innerHTML|script/);
  });
});
