/**
 * Core domain types shared by the side panel, background worker and content scripts.
 * AI wire formats live in src/ai/schema.ts (Zod) and are shared with the backend.
 */

export type CssVariable = { name: string; value: string };

/** Where a transformation applies. */
export type Scope = { kind: "global" } | { kind: "domain" } | { kind: "page"; path: string };

export type TransformationSource = "ai" | "preset" | "manual" | "focus" | "accessibility" | "design-system";

export type TransformMode =
  | "custom"
  | "visual"
  | "dark"
  | "geocities"
  | "scandinavian"
  | "focus"
  | "accessibility"
  | "design-system";

/**
 * Allowlisted element operations. Each compiles to CSS (see transformations/operations.ts),
 * so they are reversible by removing the stylesheet. No operation deletes nodes.
 */
export const OPERATION_KINDS = ["hide", "dim", "emphasize", "enlarge", "simplify", "readable"] as const;
export type OperationKind = (typeof OPERATION_KINDS)[number];

export interface ElementOperation {
  op: OperationKind;
  selector: string;
  reason: string;
}

/** Design-system reconstruction: add verified component classes to matched elements. */
export interface ClassMapping {
  selector: string;
  component: string;
  variant: string | null;
  classes: string[];
  confidence: number;
}

export const CVD_TYPES = ["protanopia", "deuteranopia", "tritanopia"] as const;
export type CvdType = (typeof CVD_TYPES)[number];

/** Runtime features implemented by the content script (not expressible as static CSS). */
export type RuntimeFeature = "contrast-fix" | `cvd:${CvdType}`;

export interface TransformationDetails {
  tokens: { name: string; value: string; purpose: string }[];
  typography: string[];
  colors: string[];
  spacing: string[];
  layout: string[];
  accessibility: string[];
  risks: string[];
  unsupported: string[];
}

export interface DesignSystemPayload {
  name: string;
  /** Sanitised stylesheet text fetched (by the backend) from the design system's own URLs. */
  stylesheet: string;
  /** Origins the stylesheet may reference with url() (the design system's fonts/images). */
  allowedOrigins: string[];
  themes: Record<string, CssVariable[]>;
  activeTheme: string | null;
  unmapped: { selector: string; reason: string }[];
}

export interface Transformation {
  id: string;
  source: TransformationSource;
  mode: TransformMode;
  title: string;
  /** The user's instruction (AI) or a description (preset/manual). */
  prompt: string;
  summary: string;
  scope: Scope;
  css: string;
  variables: CssVariable[];
  /** Filters merged into a single `html { filter }` so modes like dark + CVD compose. */
  htmlFilters: string[];
  operations: ElementOperation[];
  classMappings: ClassMapping[];
  features: RuntimeFeature[];
  details?: TransformationDetails;
  designSystem?: DesignSystemPayload;
  presetId?: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Everything stored for one domain, or for "*" (global preferences). */
export interface SiteProfile {
  key: string;
  paused: boolean;
  transformations: Transformation[];
  /** Redo stack: transformations removed by Undo, most recent last. */
  redo: Transformation[];
  updatedAt: number;
}

export type HistoryAction =
  | "add"
  | "undo"
  | "redo"
  | "toggle"
  | "edit"
  | "delete"
  | "reset"
  | "reapply"
  | "pause"
  | "resume";

export interface HistoryEntry {
  id: string;
  domain: string;
  action: HistoryAction;
  transformationId: string | null;
  title: string;
  prompt: string | null;
  summary: string;
  timestamp: number;
  /** State references: the enabled transformation ids before and after the action. */
  prevState: string[];
  nextState: string[];
}

export interface DesignSystemConfig {
  source: "none" | "manifest" | "mcp";
  /** URL of a StyleLayer design-system manifest JSON (see docs/design-system-manifest.md). */
  manifestUrl: string;
  /** Stylesheets to load when rendering components (MCP mode; manifest mode lists its own). */
  stylesheetUrls: string[];
}

export interface Settings {
  backendUrl: string;
  /** Optional shared secret for the backend (BACKEND_TOKEN). Not an Anthropic key. */
  backendToken: string;
  /** Explicit consent to send a sanitised page summary to the AI backend. */
  aiConsent: boolean;
  consentedAt: number | null;
  /** Master switch: when false, no transformations run on any site. */
  enabledEverywhere: boolean;
  designSystem: DesignSystemConfig;
}

/** Sanitised page description sent to the AI. Never includes form values. */
export interface PageContext {
  url: string;
  title: string;
  lang: string;
  colorScheme: "light" | "dark" | "unknown";
  baseStyles: { background: string; color: string; fontFamily: string; fontSize: string };
  landmarks: string[];
  headings: string[];
  structure: string[];
  inventory: InventoryItem[];
}

export type InventoryKind = "header" | "nav" | "hero" | "button" | "link" | "card" | "form" | "input" | "section" | "footer" | "repeated";

export interface InventoryItem {
  kind: InventoryKind;
  selector: string;
  count: number;
  sample: string;
}

/** Element the focus-mode detector proposes hiding; the user must approve it. */
export interface DistractionCandidate {
  selector: string;
  label: string;
  reason: string;
  count: number;
}

/** What the content script reports after rendering. */
export interface RenderReport {
  domain: string;
  activeTransformations: number;
  cssBytes: number;
  matchedOperations: number;
  blockedOperations: { selector: string; reason: string }[];
  appliedClassMappings: number;
  contrastFixes: number;
  usingFallbackSheet: boolean;
}

export type JobStage =
  | "submitted"
  | "analysing"
  | "generating"
  | "applying"
  | "success"
  | "failed"
  | "no-changes"
  | "unsupported";
