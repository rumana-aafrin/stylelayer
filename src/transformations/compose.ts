/**
 * Composes the stylesheet and runtime instructions for one page from the global
 * profile, the domain profile and page-specific overrides (in that cascade order,
 * so more specific preferences win).
 */
import type { ClassMapping, CssVariable, ElementOperation, RuntimeFeature, SiteProfile, Transformation } from "../types";
import { DEFAULT_MAX_CSS, sanitizeCss } from "../lib/sanitizeCss";
import { compileOperations } from "./operations";

const DS_MAX_CSS = 800_000;

export interface ComposeInput {
  site: SiteProfile | null;
  global: SiteProfile | null;
  path: string;
  enabledEverywhere: boolean;
  /** Content-script guard; returns false to block an operation (e.g. hiding essential UI). */
  allowOperation?: (op: ElementOperation, t: Transformation) => boolean;
}

export interface RenderPlan {
  css: string;
  active: Transformation[];
  operations: ElementOperation[];
  blocked: ElementOperation[];
  classMappings: ClassMapping[];
  features: RuntimeFeature[];
}

export const EMPTY_PLAN: RenderPlan = { css: "", active: [], operations: [], blocked: [], classMappings: [], features: [] };

export function pathMatches(scopePath: string, path: string): boolean {
  if (scopePath.endsWith("*")) return path.startsWith(scopePath.slice(0, -1));
  return scopePath.replace(/\/+$/, "") === path.replace(/\/+$/, "");
}

export function activeTransformations(input: Omit<ComposeInput, "allowOperation">): Transformation[] {
  if (!input.enabledEverywhere) return [];
  const globals = input.global && !input.global.paused ? input.global.transformations : [];
  const site = input.site && !input.site.paused ? input.site.transformations : [];
  const domainLevel = site.filter((t) => t.scope.kind === "domain");
  const pageLevel = site.filter((t) => t.scope.kind === "page" && pathMatches(t.scope.path, input.path));
  return [...globals, ...domainLevel, ...pageLevel].filter((t) => t.enabled);
}

const varsBlock = (vars: CssVariable[]) =>
  vars.length
    ? `:root {\n${vars.map((v) => `  ${v.name}: ${sanitizeCss(v.value).replace(/[;{}<>]/g, "")};`).join("\n")}\n}`
    : "";

export function composeRenderPlan(input: ComposeInput): RenderPlan {
  const active = activeTransformations(input);
  if (active.length === 0) return EMPTY_PLAN;

  const operations: ElementOperation[] = [];
  const blocked: ElementOperation[] = [];
  const parts: string[] = [];
  const filters: string[] = [];
  const variables: CssVariable[] = [];
  const features = new Set<RuntimeFeature>();
  const classMappings: ClassMapping[] = [];

  for (const t of active) {
    const allowed = t.operations.filter((op) => {
      const ok = input.allowOperation ? input.allowOperation(op, t) : true;
      (ok ? operations : blocked).push(op);
      return ok;
    });
    filters.push(...t.htmlFilters);
    variables.push(...t.variables);
    t.features.forEach((f) => features.add(f));
    classMappings.push(...t.classMappings);

    const ds = t.designSystem;
    const dsVars = ds?.activeTheme ? (ds.themes[ds.activeTheme] ?? []) : [];
    // Re-sanitise at render time: never trust what is in storage.
    const dsCss = ds ? sanitizeCss(ds.stylesheet, { maxLength: DS_MAX_CSS, allowedUrlOrigins: ds.allowedOrigins }) : "";
    const body = [dsCss, varsBlock(dsVars), sanitizeCss(t.css, { maxLength: DEFAULT_MAX_CSS }), compileOperations(allowed)].filter(Boolean).join("\n");
    if (body) parts.push(`/* stylelayer:${t.source}:${t.id} ${t.title.replace(/\*\//g, "")} */\n${body}`);
  }

  // Filters compose into one declaration so dark mode + colour-vision filters can coexist.
  const filterCss = filters.length ? `html { filter: ${filters.join(" ")} !important; }` : "";
  const css = [varsBlock(variables), filterCss, ...parts].filter(Boolean).join("\n\n");

  return { css, active, operations, blocked, classMappings, features: [...features] };
}
