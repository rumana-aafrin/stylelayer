/**
 * Selector policy for AI- and user-provided selectors. Selectors are only ever used
 * in querySelectorAll and in generated CSS, never in innerHTML or script.
 */
const MAX_SELECTOR_LENGTH = 300;
// Backslashes are allowed: CSS.escape output (e.g. `.md\:flex`) needs them, and an escape inside a
// selector can't close the rule block.
const FORBIDDEN = /[{};<@]|\/\*|\*\//; // ">" is allowed: it's the child combinator
/** Selectors that would target the whole document. */
const TOO_BROAD = /^\s*(\*|html|body|:root|html\s*>\s*body|body\s*\*|html\s*\*)\s*$/i;

export function checkSelector(selector: string): { ok: true; selector: string } | { ok: false; reason: string } {
  const s = String(selector ?? "").trim();
  if (!s) return { ok: false, reason: "empty selector" };
  if (s.length > MAX_SELECTOR_LENGTH) return { ok: false, reason: "selector too long" };
  if (FORBIDDEN.test(s)) return { ok: false, reason: "selector contains forbidden characters" };
  if (TOO_BROAD.test(s)) return { ok: false, reason: "selector targets the whole page" };
  return { ok: true, selector: s };
}

/** Browser-only: does the selector parse? */
export function selectorParses(selector: string): boolean {
  try {
    document.createDocumentFragment().querySelector(selector);
    return true;
  } catch {
    return false;
  }
}

export function isSafeClassName(name: string): boolean {
  return /^[A-Za-z_-][A-Za-z0-9_-]{0,80}$/.test(name);
}
