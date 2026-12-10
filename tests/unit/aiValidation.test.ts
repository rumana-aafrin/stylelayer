import { describe, expect, it } from "vitest";
import { normalizeMappings, normalizeTransformPlan } from "../../src/ai/normalize";
import { ReconstructionPlanSchema, TransformPlanSchema } from "../../src/ai/schema";
import { DesignSystemManifestSchema } from "../../src/design-system/manifest";

const basePlan = {
  summary: "Blue palette",
  tokens: [{ name: "accent", value: "#1d4ed8", purpose: "links" }],
  typography: [],
  colors: ["links blue"],
  spacing: [],
  layout: [],
  accessibility: [],
  css: "a { color: var(--sl-accent) !important; }",
  operations: [{ op: "hide", selector: ".ad", reason: "ad" }],
  risks: [],
  unsupported: [],
};

describe("TransformPlanSchema (invalid AI output)", () => {
  it("accepts a well-formed plan", () => {
    expect(TransformPlanSchema.safeParse(basePlan).success).toBe(true);
  });
  it("rejects unknown operations, missing fields and wrong types", () => {
    expect(TransformPlanSchema.safeParse({ ...basePlan, operations: [{ op: "remove", selector: ".x", reason: "" }] }).success).toBe(false);
    expect(TransformPlanSchema.safeParse({ ...basePlan, operations: [{ op: "eval", selector: "alert(1)", reason: "" }] }).success).toBe(false);
    const { css: _css, ...noCss } = basePlan;
    expect(TransformPlanSchema.safeParse(noCss).success).toBe(false);
    expect(TransformPlanSchema.safeParse({ ...basePlan, css: 42 }).success).toBe(false);
    expect(TransformPlanSchema.safeParse("<script>").success).toBe(false);
  });
});

describe("normalizeTransformPlan", () => {
  it("sanitises CSS, namespaces tokens and drops unsafe selectors", () => {
    const n = normalizeTransformPlan(
      TransformPlanSchema.parse({
        ...basePlan,
        css: "@import url(https://evil.test/x.css); a{color:red}",
        operations: [
          { op: "hide", selector: ".ad", reason: "" },
          { op: "hide", selector: "body", reason: "" },
          { op: "hide", selector: ".x { } body", reason: "" },
        ],
      }),
    );
    expect(n.css).not.toContain("evil.test");
    expect(n.variables).toEqual([{ name: "--sl-accent", value: "#1d4ed8" }]);
    expect(n.operations.map((o) => o.selector)).toEqual([".ad"]);
    expect(n.rejected).toHaveLength(2);
  });
});

const manifest = DesignSystemManifestSchema.parse({
  name: "Test DS",
  components: [
    { name: "Button", classes: { base: ["ds-button"], variants: { primary: ["ds-button--primary"] } } },
    { name: "Card", classes: { base: ["ds-card"] } },
  ],
});

const recon = (mappings: unknown[]) =>
  ReconstructionPlanSchema.parse({ summary: "", theme: null, mappings, unmapped: [], css: "", risks: [], catalogue: [] });

describe("normalizeMappings (no fabricated components)", () => {
  it("keeps real components/classes and drops invented ones", () => {
    const { mappings, unmapped } = normalizeMappings(
      recon([
        { selector: ".btn", component: "Button", variant: "primary", classes: ["ds-button", "ds-button--primary", "ds-made-up"], confidence: 0.9, rationale: "" },
        { selector: ".hero", component: "MegaHero", variant: null, classes: ["ds-hero"], confidence: 0.95, rationale: "" },
        { selector: ".tile", component: "Card", variant: null, classes: ["ds-card"], confidence: 0.4, rationale: "" },
      ]),
      { manifest },
    );
    expect(mappings).toEqual([{ selector: ".btn", component: "Button", variant: "primary", classes: ["ds-button", "ds-button--primary"], confidence: 0.9 }]);
    expect(unmapped.map((u) => u.selector)).toEqual([".hero", ".tile"]);
  });

  it("in MCP mode, trusts only the verified catalogue", () => {
    const { mappings } = normalizeMappings(
      recon([{ selector: ".btn", component: "Button", variant: null, classes: ["ds-button"], confidence: 0.9, rationale: "" }]),
      { catalogue: [] },
    );
    expect(mappings).toHaveLength(0);
  });
});
