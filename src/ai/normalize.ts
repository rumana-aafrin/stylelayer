/**
 * Turns validated AI output into safe, bounded transformation parts.
 * Pure functions: used by the backend before responding and again by the
 * extension before saving (defence in depth).
 */
import { sanitizeCss, sanitizeVariable } from "../lib/sanitizeCss";
import { checkSelector, isSafeClassName } from "../lib/selectors";
import type { ClassMapping, CssVariable, ElementOperation, TransformationDetails } from "../types";
import type { ReconstructionPlan, TransformPlan } from "./schema";
import { allowedClassesFor, type DesignSystemManifest } from "../design-system/manifest";

const MAX_OPERATIONS = 40;
const MAX_LIST = 12;
const MIN_CONFIDENCE = 0.6;

const list = (items: string[]) => items.slice(0, MAX_LIST).map((s) => String(s).slice(0, 300));

export interface NormalizedTransform {
  summary: string;
  css: string;
  variables: CssVariable[];
  operations: ElementOperation[];
  details: TransformationDetails;
  rejected: string[];
}

export function normalizeTransformPlan(plan: TransformPlan): NormalizedTransform {
  const rejected: string[] = [];
  const variables: CssVariable[] = [];
  for (const token of plan.tokens.slice(0, 40)) {
    const v = sanitizeVariable(token.name, token.value);
    if (v) variables.push(v);
    else rejected.push(`token ${token.name}`);
  }

  const operations: ElementOperation[] = [];
  for (const op of plan.operations.slice(0, MAX_OPERATIONS)) {
    const check = checkSelector(op.selector);
    if (check.ok) operations.push({ op: op.op, selector: check.selector, reason: String(op.reason).slice(0, 200) });
    else rejected.push(`${op.op} "${op.selector.slice(0, 60)}": ${check.reason}`);
  }

  return {
    summary: String(plan.summary).slice(0, 400) || "Custom style",
    css: sanitizeCss(plan.css),
    variables,
    operations,
    rejected,
    details: {
      tokens: plan.tokens.slice(0, 40).map((t) => ({ name: t.name.slice(0, 60), value: t.value.slice(0, 120), purpose: t.purpose.slice(0, 200) })),
      typography: list(plan.typography),
      colors: list(plan.colors),
      spacing: list(plan.spacing),
      layout: list(plan.layout),
      accessibility: list(plan.accessibility),
      risks: list(plan.risks),
      unsupported: list(plan.unsupported),
    },
  };
}

export interface CatalogueEntry {
  name: string;
  classes: string[];
}

/**
 * Keeps only mappings that reference real components and classes. In manifest mode
 * the manifest is the source of truth; in MCP mode the backend passes the catalogue
 * it verified against the MCP tool results. Anything unverifiable is reported as unmapped,
 * and the original element is kept.
 */
export function normalizeMappings(
  plan: ReconstructionPlan,
  source: { manifest: DesignSystemManifest } | { catalogue: CatalogueEntry[] },
): { mappings: ClassMapping[]; unmapped: { selector: string; reason: string }[] } {
  const mappings: ClassMapping[] = [];
  const unmapped = plan.unmapped.slice(0, 40).map((u) => ({ selector: u.selector.slice(0, 300), reason: u.reason.slice(0, 200) }));

  for (const m of plan.mappings.slice(0, 60)) {
    const sel = checkSelector(m.selector);
    if (!sel.ok) {
      unmapped.push({ selector: m.selector.slice(0, 300), reason: sel.reason });
      continue;
    }
    if (!(m.confidence >= MIN_CONFIDENCE)) {
      unmapped.push({ selector: sel.selector, reason: `low confidence (${m.confidence.toFixed(2)}) for ${m.component}` });
      continue;
    }
    let allowed: Set<string> | null = null;
    if ("manifest" in source) {
      const component = source.manifest.components.find((c) => c.name === m.component);
      if (component) allowed = allowedClassesFor(component, m.variant);
    } else {
      const entry = source.catalogue.find((c) => c.name === m.component);
      if (entry) allowed = new Set(entry.classes);
    }
    if (!allowed) {
      unmapped.push({ selector: sel.selector, reason: `"${m.component}" is not a component in the design system` });
      continue;
    }
    const classes = m.classes.filter((c) => isSafeClassName(c) && allowed!.has(c));
    if (classes.length === 0) {
      unmapped.push({ selector: sel.selector, reason: `no verified classes for ${m.component}` });
      continue;
    }
    mappings.push({ selector: sel.selector, component: m.component, variant: m.variant, classes, confidence: m.confidence });
  }
  return { mappings, unmapped };
}
