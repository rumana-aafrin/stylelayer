/**
 * Zod schemas for everything that crosses the extension ↔ backend ↔ Claude boundary.
 * The same schemas are used by the backend (request validation + Claude structured
 * output) and by the extension (response validation). Nothing from the AI is used
 * until it passes these.
 */
import { z } from "zod";
import { DesignSystemManifestSchema } from "../design-system/manifest";
import { OPERATION_KINDS } from "../types";

export const MODES = ["custom", "visual", "dark", "geocities", "scandinavian", "focus", "accessibility", "design-system"] as const;

const short = (max: number) => z.string().max(max);

export const PageContextSchema = z.object({
  url: short(500),
  title: short(200),
  lang: short(20),
  colorScheme: z.enum(["light", "dark", "unknown"]),
  baseStyles: z.object({ background: short(80), color: short(80), fontFamily: short(200), fontSize: short(20) }),
  landmarks: z.array(short(200)).max(30),
  headings: z.array(short(200)).max(20),
  structure: z.array(short(200)).max(60),
  inventory: z
    .array(
      z.object({
        kind: z.enum(["header", "nav", "hero", "button", "link", "card", "form", "input", "section", "footer", "repeated"]),
        selector: short(300),
        count: z.number().int().min(0).max(100000),
        sample: short(120),
      }),
    )
    .max(60),
});

export const TransformRequestSchema = z.object({
  prompt: z.string().trim().min(2).max(2000),
  mode: z.enum(MODES),
  page: PageContextSchema,
  existingCss: z.string().max(80_000),
  targetSelector: short(300).optional(),
});
export type TransformRequest = z.infer<typeof TransformRequestSchema>;

/** Structured output Claude must return for a transformation. */
export const TransformPlanSchema = z.object({
  summary: z.string().describe("One or two sentences describing the visible change, written for the user."),
  tokens: z
    .array(z.object({ name: z.string(), value: z.string(), purpose: z.string() }))
    .describe("Design tokens, emitted as CSS custom properties --sl-<name>. Reference them in css as var(--sl-<name>)."),
  typography: z.array(z.string()).describe("Typography changes made"),
  colors: z.array(z.string()).describe("Colour changes made"),
  spacing: z.array(z.string()).describe("Spacing changes made"),
  layout: z.array(z.string()).describe("Layout changes made"),
  accessibility: z.array(z.string()).describe("Accessibility improvements made"),
  css: z.string().describe("The stylesheet. CSS only. No @import, no url() except data: images."),
  operations: z
    .array(z.object({ op: z.enum(OPERATION_KINDS), selector: z.string(), reason: z.string() }))
    .describe("Allowlisted element operations, each targeting a CSS selector."),
  risks: z.array(z.string()).describe("Anything that might break or look wrong"),
  unsupported: z.array(z.string()).describe("Parts of the request that could not be done with CSS and the allowed operations"),
});
export type TransformPlan = z.infer<typeof TransformPlanSchema>;

export const ReconstructRequestSchema = z.object({
  prompt: z.string().trim().max(2000),
  page: PageContextSchema,
  designSystem: z.discriminatedUnion("source", [
    z.object({ source: z.literal("manifest"), manifest: DesignSystemManifestSchema }),
    z.object({ source: z.literal("mcp") }),
  ]),
});
export type ReconstructRequest = z.infer<typeof ReconstructRequestSchema>;

/** Structured output Claude must return for a design-system reconstruction. */
export const ReconstructionPlanSchema = z.object({
  summary: z.string(),
  theme: z.string().nullable().describe("Name of the design-system theme to use, or null"),
  mappings: z
    .array(
      z.object({
        selector: z.string(),
        component: z.string().describe("Exact component name from the design system"),
        variant: z.string().nullable(),
        classes: z.array(z.string()).describe("Exact class names from that component's definition"),
        confidence: z.number().describe("0 to 1. Below 0.6 the element is left untouched."),
        rationale: z.string(),
      }),
    )
    .describe("Page elements mapped to real design-system components"),
  unmapped: z.array(z.object({ selector: z.string(), reason: z.string() })),
  css: z.string().describe("CSS that styles elements no component covers, using only the design system's tokens via var(). CSS only."),
  risks: z.array(z.string()),
  /** MCP mode only: the catalogue Claude read from the design system server. */
  catalogue: z
    .array(z.object({ name: z.string(), classes: z.array(z.string()) }))
    .describe("MCP mode: the components (and their classes) you read from the design-system tools. Empty in manifest mode."),
});
export type ReconstructionPlan = z.infer<typeof ReconstructionPlanSchema>;

export const DesignSystemFetchRequestSchema = z.object({
  manifestUrl: z.string().url().optional(),
  stylesheetUrls: z.array(z.string().url()).max(10).default([]),
});

export const DesignSystemFetchResponseSchema = z.object({
  manifest: DesignSystemManifestSchema.nullable(),
  stylesheet: z.string(),
  allowedOrigins: z.array(z.string()),
});
export type DesignSystemFetchResponse = z.infer<typeof DesignSystemFetchResponseSchema>;

export const ErrorBodySchema = z.object({ error: z.string(), code: z.string().optional() });
