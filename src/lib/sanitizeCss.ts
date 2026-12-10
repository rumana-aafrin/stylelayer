/**
 * Defensive CSS filter applied to anything injected into a page.
 * AI output is influenced by page content (untrusted), so we strip constructs that
 * could execute script, load remote resources or exfiltrate data
 * (e.g. attribute-selector + background-image "CSS keyloggers").
 */
export interface SanitizeOptions {
  maxLength?: number;
  /** Origins whose url() references are kept (design-system fonts/images). */
  allowedUrlOrigins?: string[];
}

export const DEFAULT_MAX_CSS = 60_000;

const BLOCKED_PATTERNS: RegExp[] = [
  /@import[^;]*;?/gi,
  /@namespace[^;]*;?/gi,
  /@charset[^;]*;?/gi,
  /expression\s*\(/gi,
  /javascript\s*:/gi,
  /vbscript\s*:/gi,
  /-moz-binding\s*:[^;}]*/gi,
  /behavior\s*:[^;}]*/gi,
  /<\/?\s*style/gi,
  /<!--|-->/g,
];

const URL_PATTERN = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;
const IMAGE_SET_PATTERN = /(?:-webkit-)?image-set\(/gi;
const DATA_IMAGE = /^data:image\/(png|gif|jpeg|webp|svg\+xml)[;,]/i;

function isAllowedUrl(target: string, allowedOrigins: string[]): boolean {
  const t = target.trim();
  if (DATA_IMAGE.test(t)) return true;
  if (t.startsWith("#")) return true; // same-document SVG filter references, e.g. url(#sl-cvd)
  if (allowedOrigins.length === 0) return false;
  try {
    return allowedOrigins.includes(new URL(t).origin);
  } catch {
    return false;
  }
}

export function sanitizeCss(input: unknown, options: SanitizeOptions = {}): string {
  const allowed = options.allowedUrlOrigins ?? [];
  let css = String(input ?? "").slice(0, options.maxLength ?? DEFAULT_MAX_CSS);
  // Escapes can smuggle blocked keywords (e.g. "\75 rl(" is "url("). Decode escaped letters so
  // the filters below see the real word. Other escapes stay as they are: icon fonts use "\e900"
  // and utility-class selectors use "\:" (e.g. ".md\:flex").
  css = css.replace(/\\([0-9a-f]{1,6})\s?/gi, (match, hex: string) => {
    const code = parseInt(hex, 16);
    return (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a) ? String.fromCharCode(code) : match;
  });
  css = css.replace(/\\([g-z])/gi, "$1"); // "\u\r\l(" style escapes (a-f are hex and handled above)
  css = css.replace(URL_PATTERN, (match, _q: string, target: string) => (isAllowedUrl(target, allowed) ? match : "none"));
  css = css.replace(IMAGE_SET_PATTERN, "none(");
  for (const pattern of BLOCKED_PATTERNS) css = css.replace(pattern, "");
  return css;
}

const VAR_NAME = /^--sl-[a-z0-9-]{1,48}$/;

/** Accepts design-token names like "accent" or "--sl-accent" and normalises to --sl-*. */
export function sanitizeVariable(name: string, value: string): { name: string; value: string } | null {
  const normalised = name.startsWith("--sl-") ? name.toLowerCase() : `--sl-${name.replace(/^-+/, "").toLowerCase().replace(/[^a-z0-9-]/g, "-")}`;
  if (!VAR_NAME.test(normalised)) return null;
  const clean = sanitizeCss(value).replace(/[;{}<>]/g, "").trim().slice(0, 200);
  return clean ? { name: normalised, value: clean } : null;
}

/** For raw design-system tokens, which keep their own names (e.g. --color-brand). */
export function sanitizeTokenVariable(name: string, value: string): { name: string; value: string } | null {
  if (!/^--[A-Za-z0-9_-]{1,80}$/.test(name)) return null;
  const clean = sanitizeCss(value).replace(/[;{}<>]/g, "").trim().slice(0, 300);
  return clean ? { name, value: clean } : null;
}
