/**
 * Deterministic, offline transformations. No AI call and no network: instant,
 * free and predictable. CSS-only, so links, forms and scripts keep working.
 */
import type { CssVariable, RuntimeFeature, TransformMode } from "../types";

export interface Preset {
  id: string;
  name: string;
  description: string;
  mode: TransformMode;
  css: string;
  variables: CssVariable[];
  htmlFilters: string[];
  features: RuntimeFeature[];
}

const MEDIA = "img, picture, video, canvas, iframe, embed, object, svg image, [style*='background-image']";

const STAR_TILE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64'%3E%3Crect width='64' height='64' fill='%23000066'/%3E%3Ctext x='8' y='22' font-size='14' fill='%23ffff66'%3E%E2%98%85%3C/text%3E%3Ctext x='40' y='54' font-size='10' fill='%2366ffff'%3E%E2%9C%A6%3C/text%3E%3C/svg%3E";

export const PRESETS: Record<string, Preset> = {
  dark: {
    id: "dark",
    name: "Dark mode",
    description: "Inverts light pages and keeps photos and video natural. Best on light sites.",
    mode: "dark",
    variables: [],
    htmlFilters: ["invert(0.9)", "hue-rotate(180deg)"],
    features: [],
    css: `html { background: #fff !important; }\n${MEDIA} { filter: invert(1) hue-rotate(180deg) !important; }`,
  },
  scandinavian: {
    id: "scandinavian",
    name: "Minimalist",
    description: "Scandinavian calm: warm neutrals, generous whitespace, restrained type.",
    mode: "scandinavian",
    htmlFilters: [],
    features: [],
    variables: [
      { name: "--sl-scandi-bg", value: "#f6f4ef" },
      { name: "--sl-scandi-surface", value: "#fbfaf7" },
      { name: "--sl-scandi-ink", value: "#2a2926" },
      { name: "--sl-scandi-muted", value: "#6b6760" },
      { name: "--sl-scandi-line", value: "#e4e0d7" },
      { name: "--sl-scandi-accent", value: "#4a5d52" },
      { name: "--sl-scandi-font", value: '"Inter", "Helvetica Neue", Arial, sans-serif' },
    ],
    css: `body { background: var(--sl-scandi-bg) !important; color: var(--sl-scandi-ink) !important; font-family: var(--sl-scandi-font) !important; line-height: 1.7 !important; letter-spacing: 0.005em !important; }
h1, h2, h3, h4 { font-family: var(--sl-scandi-font) !important; font-weight: 400 !important; letter-spacing: -0.01em !important; color: var(--sl-scandi-ink) !important; line-height: 1.25 !important; }
h1 { margin-block: 0.6em 0.5em !important; } h2, h3 { margin-block: 1.4em 0.5em !important; }
p, li { color: var(--sl-scandi-ink) !important; }
small, figcaption, time { color: var(--sl-scandi-muted) !important; }
a { color: var(--sl-scandi-accent) !important; text-decoration-thickness: 1px !important; text-underline-offset: 0.2em !important; }
header, nav, footer, aside, section, article, main, div[class*="card"], div[class*="Card"] { box-shadow: none !important; background-image: none !important; }
header, footer { background: var(--sl-scandi-surface) !important; border-color: var(--sl-scandi-line) !important; }
button, input[type="submit"], input[type="button"], a[class*="button"], a[class*="btn"], .btn { border-radius: 2px !important; box-shadow: none !important; background-image: none !important; font-family: var(--sl-scandi-font) !important; font-weight: 500 !important; letter-spacing: 0.02em !important; }
input, select, textarea { border-radius: 2px !important; border: 1px solid var(--sl-scandi-line) !important; background: var(--sl-scandi-surface) !important; box-shadow: none !important; }
hr { border: 0 !important; border-top: 1px solid var(--sl-scandi-line) !important; }
img { border-radius: 2px !important; }`,
  },
  geocities: {
    id: "geocities",
    name: "90s GeoCities",
    description: "Starry backgrounds, Comic Sans, bevelled borders and neon links.",
    mode: "geocities",
    htmlFilters: [],
    features: [],
    variables: [
      { name: "--sl-geo-ink", value: "#ffff66" },
      { name: "--sl-geo-link", value: "#66ffff" },
      { name: "--sl-geo-visited", value: "#ff99ff" },
      { name: "--sl-geo-font", value: '"Comic Sans MS", "Comic Sans", "Chalkboard SE", cursive' },
    ],
    css: `html, body { background: #000066 url("${STAR_TILE}") repeat !important; }
body, body * { font-family: var(--sl-geo-font) !important; }
body, p, li, td, th, span, div, label, dd, dt { color: var(--sl-geo-ink) !important; background-color: transparent !important; }
header, nav, footer, aside, section, article, main, [class*="card"], [class*="Card"] { background: rgba(0, 0, 40, 0.55) !important; border: 4px ridge #c0c0c0 !important; box-shadow: none !important; }
h1, h2, h3 { color: #ff66cc !important; text-shadow: 2px 2px 0 #000, 0 0 8px #ff00ff !important; text-align: center !important; }
h1::before, h1::after { content: " ★ " !important; color: #ffff00 !important; }
a, a * { color: var(--sl-geo-link) !important; text-decoration: underline !important; }
a:visited, a:visited * { color: var(--sl-geo-visited) !important; }
a:hover { background: #ffff00 !important; color: #000066 !important; }
img { border: 3px outset #c0c0c0 !important; }
button, input[type="submit"], input[type="button"] { background: #c0c0c0 !important; color: #000 !important; border: 3px outset #fff !important; border-radius: 0 !important; font-weight: bold !important; }
button:active, input[type="submit"]:active { border-style: inset !important; }
input, select, textarea { background: #fff !important; color: #000 !important; border: 2px inset #c0c0c0 !important; border-radius: 0 !important; }
hr { border: 0 !important; height: 6px !important; background: linear-gradient(90deg, red, orange, yellow, lime, cyan, blue, magenta) !important; }`,
  },
  "large-type": {
    id: "large-type",
    name: "Larger typography",
    description: "Bigger body text, taller lines and comfortable measure.",
    mode: "visual",
    htmlFilters: [],
    features: [],
    variables: [
      { name: "--sl-type-scale", value: "1.2" },
      { name: "--sl-type-leading", value: "1.7" },
    ],
    css: `html { font-size: calc(100% * var(--sl-type-scale)) !important; }
body, p, li, dd, td, blockquote { line-height: var(--sl-type-leading) !important; }
p, li, dd, blockquote { max-width: 75ch !important; }`,
  },
  "hide-ads": {
    id: "hide-ads",
    name: "Hide common ads",
    description: "Hides well-known ad slots and ad iframes.",
    mode: "focus",
    htmlFilters: [],
    features: [],
    variables: [],
    css: `[id^="google_ads"], [id^="div-gpt-ad"], ins.adsbygoogle, [data-ad-slot], [data-ad-unit], [class*="ad-slot"], [class*="adslot"], [class*="advert"]:not(body):not(html),
iframe[src*="doubleclick.net"], iframe[src*="googlesyndication.com"], iframe[src*="amazon-adsystem.com"], iframe[id^="google_ads"] { display: none !important; }`,
  },
};

export interface CustomTheme {
  accent: string;
  background: string;
  text: string;
  font: "system" | "serif" | "rounded" | "mono";
  radius: number;
}

const FONT_STACKS: Record<CustomTheme["font"], string> = {
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  serif: 'Georgia, "Iowan Old Style", "Times New Roman", serif',
  rounded: '"Nunito", "Varela Round", ui-rounded, system-ui, sans-serif',
  mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
};

const HEX = /^#[0-9a-f]{3,8}$/i;

/** Builds a theme preset from the user's choices in the Custom theme panel. */
export function buildCustomTheme(theme: CustomTheme): Preset {
  const accent = HEX.test(theme.accent) ? theme.accent : "#6d28d9";
  const bg = HEX.test(theme.background) ? theme.background : "#ffffff";
  const text = HEX.test(theme.text) ? theme.text : "#111111";
  const radius = Math.max(0, Math.min(24, Math.round(theme.radius)));
  return {
    id: "custom-theme",
    name: "Custom theme",
    description: `Accent ${accent}, ${theme.font} type, ${radius}px corners`,
    mode: "visual",
    htmlFilters: [],
    features: [],
    variables: [
      { name: "--sl-theme-accent", value: accent },
      { name: "--sl-theme-bg", value: bg },
      { name: "--sl-theme-text", value: text },
      { name: "--sl-theme-font", value: FONT_STACKS[theme.font] },
      { name: "--sl-theme-radius", value: `${radius}px` },
    ],
    css: `body { background: var(--sl-theme-bg) !important; color: var(--sl-theme-text) !important; font-family: var(--sl-theme-font) !important; }
p, li, td, dd, h1, h2, h3, h4, h5, h6, label, span { color: inherit; }
a { color: var(--sl-theme-accent) !important; }
button, input[type="submit"], input[type="button"], a[class*="button"], a[class*="btn"], .btn { background: var(--sl-theme-accent) !important; color: #fff !important; border-color: var(--sl-theme-accent) !important; border-radius: var(--sl-theme-radius) !important; background-image: none !important; }
input, select, textarea, img, [class*="card"], [class*="Card"] { border-radius: var(--sl-theme-radius) !important; }
:focus-visible { outline: 3px solid var(--sl-theme-accent) !important; outline-offset: 2px !important; }`,
  };
}
