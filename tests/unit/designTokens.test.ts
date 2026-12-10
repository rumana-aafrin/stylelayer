import { describe, expect, it } from "vitest";
import type { DesignSystemManifest } from "../../src/design-system/manifest";
import { enforceTokens, removedNote, tokenNames, tokensForPrompt } from "../../src/design-system/tokens";

const manifest: DesignSystemManifest = {
  name: "Test DS",
  version: "1",
  stylesheets: [],
  themes: [
    {
      name: "light",
      tokens: {
        "--ds-blue-500": "#2255ff",
        "--ds-button-primary-bg": "var(--ds-blue-500)",
        "--ds-radius-md": "var(--ds-radius-base)",
        "--ds-viz-series-1": "var(--ds-blue-500)",
      },
    },
    { name: "dark", tokens: { "--ds-button-primary-bg": "#88aaff", "--ds-dark-only": "#000" } },
  ],
  components: [{ name: "Button", description: "", classes: { base: ["ds-button"], variants: {} }, guidelines: "", props: [] }],
};
const known = tokenNames(manifest);
const isKnown = (n: string) => known.has(n);

describe("design-system token grounding", () => {
  it("collects token names from every theme", () => {
    expect(known.has("--ds-dark-only")).toBe(true);
    expect(known.has("--ds-blue-500")).toBe(true);
  });

  it("offers the semantic (alias) tier to the model and skips chart tokens", () => {
    const names = tokensForPrompt(manifest);
    expect(names).toContain("--ds-button-primary-bg");
    expect(names).not.toContain("--ds-blue-500"); // raw palette step
    expect(names).not.toContain("--ds-viz-series-1"); // charts aren't page styling
  });

  it("keeps declarations that use real tokens or plain values", () => {
    const css = "button.cta { background: var(--ds-button-primary-bg); border-radius: var(--ds-radius-md); display: inline-flex; }";
    const r = enforceTokens(css, isKnown);
    expect(r.removed).toEqual([]);
    expect(r.css).toContain("var(--ds-button-primary-bg)");
    expect(r.css).toContain("display: inline-flex");
  });

  it("removes declarations that use invented tokens, even inside fallbacks and @media", () => {
    const css = "@media (min-width: 40em) { .card { color: var(--ds-made-up); padding: 1rem; } } input { border-color: var(--ds-button-primary-bg, var(--ds-fake-border)); }";
    const r = enforceTokens(css, isKnown);
    expect(r.css).not.toContain("--ds-made-up");
    expect(r.css).not.toContain("--ds-fake-border");
    expect(r.css).toContain("padding: 1rem");
    expect(r.removed).toHaveLength(2);
  });

  it("refuses to redefine design-system tokens, but allows StyleLayer's own --sl-* properties", () => {
    const r = enforceTokens(":root { --ds-button-primary-bg: hotpink; --sl-gap: 8px; } a { gap: var(--sl-gap); }", isKnown);
    expect(r.css).not.toContain("hotpink");
    expect(r.css).toContain("--sl-gap: 8px");
    expect(r.css).toContain("var(--sl-gap)");
  });

  it("doesn't split data: URLs on their semicolons", () => {
    const r = enforceTokens(".tag { background: url(data:image/png;base64,AAAA) no-repeat; color: var(--ds-button-primary-bg); }", isKnown);
    expect(r.removed).toEqual([]);
    expect(r.css).toContain("url(data:image/png;base64,AAAA) no-repeat");
  });

  it("summarises what was removed for the panel", () => {
    expect(removedNote([], "Test DS")).toBeNull();
    expect(removedNote(["color: var(--x)"], "Test DS")).toMatch(/Removed 1 CSS declaration\(s\) that used tokens Test DS doesn't define/);
  });
});
