import type { DesignSystemManifest } from "./manifest";

/**
 * Design-token grounding for design-system CSS.
 *
 * In a rebuild, Claude may style elements that no component class covers (a site's own
 * buttons, inputs, cards, tables…) with CSS. That CSS may only use the design system's
 * real tokens. These helpers give Claude the token list and remove any declaration that
 * references or redefines a custom property the design system doesn't define, so the
 * result is "styled with the design system's tokens", never with invented ones.
 */

const MAX_PROMPT_TOKENS = 500;
/** Token families that don't help restyle a website's elements (charts, motion, stacking). */
const NOT_FOR_PAGES = /viz|animation|layer|texture/i;

/** Every token name defined by any of the manifest's themes. */
export function tokenNames(manifest: DesignSystemManifest): Set<string> {
  return new Set(manifest.themes.flatMap((t) => Object.keys(t.tokens)));
}

/**
 * Token names to show the model. Prefers the semantic tier (tokens whose value is an alias,
 * e.g. --ed-theme-button-primary-color-background-default: var(--ed-color-…)), which is what
 * components are meant to consume; raw palette steps are left out unless there are no aliases.
 */
export function tokensForPrompt(manifest: DesignSystemManifest): string[] {
  const first = manifest.themes[0]?.tokens ?? {};
  const names = Object.keys(first).filter((n) => !NOT_FOR_PAGES.test(n));
  const semantic = names.filter((n) => /^\s*var\(/.test(first[n] ?? ""));
  return (semantic.length ? semantic : names).slice(0, MAX_PROMPT_TOKENS);
}

export interface TokenCheck {
  css: string;
  /** Declarations removed, for reporting (e.g. "color: var(--ed-made-up)"). */
  removed: string[];
}

const VAR_REF = /var\(\s*(--[A-Za-z0-9_-]+)/g;

/** Splits a declaration block on ";" outside parentheses and quotes (data: URLs contain ";"). */
function splitDeclarations(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]!;
    if (quote) {
      if (ch === quote && body[i - 1] !== "\\") quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === ";" && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return parts;
}

/**
 * Removes declarations that reference an unknown custom property, or that set a custom
 * property other than StyleLayer's own --sl-* (redefining a design-system token is not allowed).
 * Works on innermost blocks, so nested @media rules are handled too.
 */
export function enforceTokens(css: string, isKnown: (name: string) => boolean): TokenCheck {
  const removed: string[] = [];
  const out = css.replace(/\{([^{}]*)\}/g, (_block, body: string) => {
    const kept = splitDeclarations(body)
      .map((d) => d.trim())
      .filter((d) => {
        if (!d) return false;
        const prop = d.slice(0, d.indexOf(":")).trim();
        const sets = prop.startsWith("--") && !prop.startsWith("--sl-");
        const unknown = [...d.matchAll(VAR_REF)].some((m) => !m[1]!.startsWith("--sl-") && !isKnown(m[1]!));
        if (sets || unknown) {
          removed.push(d.replace(/\s+/g, " ").slice(0, 160));
          return false;
        }
        return true;
      });
    return kept.length ? `{ ${kept.join("; ")}; }` : "{}";
  });
  return { css: out, removed };
}

/** Human-readable summary for the panel's risk notes. */
export function removedNote(removed: string[], dsName: string): string | null {
  if (removed.length === 0) return null;
  const sample = removed.slice(0, 3).join(" · ");
  return `Removed ${removed.length} CSS declaration(s) that used tokens ${dsName} doesn't define: ${sample}${removed.length > 3 ? " …" : ""}`;
}
