import { describe, expect, it } from "vitest";
import { composeRenderPlan, pathMatches } from "../../src/transformations/compose";
import type { SiteProfile, Transformation } from "../../src/types";

const t = (over: Partial<Transformation>): Transformation => ({
  id: Math.random().toString(36).slice(2),
  source: "preset",
  mode: "custom",
  title: "t",
  prompt: "",
  summary: "",
  scope: { kind: "domain" },
  css: "",
  variables: [],
  htmlFilters: [],
  operations: [],
  classMappings: [],
  features: [],
  enabled: true,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});
const profile = (key: string, ts: Transformation[], paused = false): SiteProfile => ({ key, paused, transformations: ts, redo: [], updatedAt: 1 });

describe("composeRenderPlan", () => {
  it("cascades global → domain → page and respects page paths", () => {
    const plan = composeRenderPlan({
      global: profile("*", [t({ css: ".g{}", scope: { kind: "global" } })]),
      site: profile("x.com", [t({ css: ".d{}" }), t({ css: ".p{}", scope: { kind: "page", path: "/a" } }), t({ css: ".other{}", scope: { kind: "page", path: "/b" } })]),
      path: "/a",
      enabledEverywhere: true,
    });
    expect(plan.css.indexOf(".g{}")).toBeLessThan(plan.css.indexOf(".d{}"));
    expect(plan.css.indexOf(".d{}")).toBeLessThan(plan.css.indexOf(".p{}"));
    expect(plan.css).not.toContain(".other{}");
  });

  it("is empty when paused, disabled everywhere, or all layers are off", () => {
    const site = profile("x.com", [t({ css: ".d{}" })]);
    expect(composeRenderPlan({ site: { ...site, paused: true }, global: null, path: "/", enabledEverywhere: true }).css).toBe("");
    expect(composeRenderPlan({ site, global: null, path: "/", enabledEverywhere: false }).css).toBe("");
    expect(composeRenderPlan({ site: profile("x.com", [t({ css: ".d{}", enabled: false })]), global: null, path: "/", enabledEverywhere: true }).css).toBe("");
  });

  it("merges html filters so dark mode and CVD compose", () => {
    const plan = composeRenderPlan({
      site: profile("x.com", [t({ htmlFilters: ["invert(0.9)", "hue-rotate(180deg)"] }), t({ htmlFilters: ["url(#sl-cvd-protanopia)"] })]),
      global: null,
      path: "/",
      enabledEverywhere: true,
    });
    expect(plan.css).toContain("html { filter: invert(0.9) hue-rotate(180deg) url(#sl-cvd-protanopia) !important; }");
  });

  it("lets a guard block operations and reports them", () => {
    const plan = composeRenderPlan({
      site: profile("x.com", [t({ source: "ai", operations: [{ op: "hide", selector: "main", reason: "" }, { op: "hide", selector: ".ad", reason: "" }] })]),
      global: null,
      path: "/",
      enabledEverywhere: true,
      allowOperation: (op) => op.selector !== "main",
    });
    expect(plan.blocked.map((o) => o.selector)).toEqual(["main"]);
    expect(plan.css).toContain(".ad { display: none");
    expect(plan.css).not.toContain("main { display: none");
  });

  it("re-sanitises stored CSS at render time", () => {
    const plan = composeRenderPlan({ site: profile("x.com", [t({ css: "@import url(https://evil.test/a.css); a{color:red}" })]), global: null, path: "/", enabledEverywhere: true });
    expect(plan.css).not.toContain("evil.test");
  });
});

describe("pathMatches", () => {
  it("matches exact paths (ignoring trailing slashes) and prefix wildcards", () => {
    expect(pathMatches("/a/", "/a")).toBe(true);
    expect(pathMatches("/a", "/a/b")).toBe(false);
    expect(pathMatches("/blog/*", "/blog/post-1")).toBe(true);
  });
});
