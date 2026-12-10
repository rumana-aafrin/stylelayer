import { z } from "zod";

/**
 * StyleLayer design-system manifest: a JSON description of a design system's
 * stylesheets, themes (token sets) and components. Hosted by the design system
 * (or exported from its docs/MCP) and referenced by URL in Settings.
 * See docs/design-system-manifest.md.
 */
export const DesignSystemComponentSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(1000).default(""),
  /** Classes that render the component. Only these may ever be added to page elements. */
  classes: z.object({
    base: z.array(z.string()).max(10),
    variants: z.record(z.string(), z.array(z.string()).max(10)).default({}),
  }),
  guidelines: z.string().max(2000).default(""),
  props: z.array(z.string().max(80)).max(40).default([]),
});

export const DesignSystemManifestSchema = z.object({
  name: z.string().min(1).max(80),
  version: z.string().max(40).default(""),
  stylesheets: z.array(z.string().url()).max(10).default([]),
  themes: z
    .array(z.object({ name: z.string().min(1).max(40), tokens: z.record(z.string(), z.string()) }))
    .max(10)
    .default([]),
  components: z.array(DesignSystemComponentSchema).min(1).max(150),
});

export type DesignSystemManifest = z.infer<typeof DesignSystemManifestSchema>;
export type DesignSystemComponent = z.infer<typeof DesignSystemComponentSchema>;

/** Every class name a component (any variant) is allowed to apply. */
export function allowedClassesFor(component: DesignSystemComponent, variant: string | null): Set<string> {
  const set = new Set(component.classes.base);
  if (variant && component.classes.variants[variant]) for (const c of component.classes.variants[variant]!) set.add(c);
  return set;
}

/** Compact catalogue sent to the AI (keeps prompts small). */
export function catalogueForPrompt(manifest: DesignSystemManifest) {
  return {
    name: manifest.name,
    themes: manifest.themes.map((t) => t.name),
    components: manifest.components.map((c) => ({
      name: c.name,
      description: c.description.slice(0, 300),
      baseClasses: c.classes.base,
      variants: Object.fromEntries(Object.entries(c.classes.variants)),
      guidelines: c.guidelines.slice(0, 400),
    })),
  };
}
