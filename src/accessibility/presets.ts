import type { CvdType } from "../types";
import type { Preset } from "../transformations/presets";
import { cvdFilterId } from "./cvd";

/** Accessibility building blocks offered in the Accessibility panel. */
export const ACCESSIBILITY_PRESETS: Record<string, Preset> = {
  "reduce-motion": {
    id: "reduce-motion",
    name: "Reduce motion",
    description: "Stops animations, transitions, autoplaying smooth scroll and parallax.",
    mode: "accessibility",
    htmlFilters: [],
    features: [],
    variables: [],
    css: `*, *::before, *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; scroll-behavior: auto !important; }
html { scroll-behavior: auto !important; }`,
  },
  readable: {
    id: "readable",
    name: "Readable typography",
    description: "Larger text, 1.7 line height, 70ch line length, clearer paragraph spacing.",
    mode: "accessibility",
    htmlFilters: [],
    features: [],
    variables: [{ name: "--sl-a11y-leading", value: "1.7" }],
    css: `body { font-size: max(1.0625rem, 1em) !important; line-height: var(--sl-a11y-leading) !important; }
p, li, dd, blockquote { max-width: 70ch !important; line-height: var(--sl-a11y-leading) !important; }
p { margin-block: 0 1em !important; }
p, li, td, dd { text-align: start !important; }`,
  },
  dyslexia: {
    id: "dyslexia",
    name: "Dyslexia-friendly",
    description: "Open letterforms with wider letter and word spacing.",
    mode: "accessibility",
    htmlFilters: [],
    features: [],
    variables: [{ name: "--sl-a11y-font", value: '"Atkinson Hyperlegible", "Lexend", Verdana, Tahoma, sans-serif' }],
    css: `body, body :not(code):not(pre):not(kbd):not(samp):not(i[class]):not(span[class*="icon"]):not([class*="Icon"]):not([aria-hidden="true"]) {
  font-family: var(--sl-a11y-font) !important; letter-spacing: 0.035em !important; word-spacing: 0.12em !important; }
p, li { line-height: 1.8 !important; }`,
  },
  "focus-indicators": {
    id: "focus-indicators",
    name: "Better focus indicators",
    description: "A thick, high-contrast ring on whatever has keyboard focus.",
    mode: "accessibility",
    htmlFilters: [],
    features: [],
    variables: [{ name: "--sl-focus", value: "#ffbf47" }],
    css: `:focus-visible { outline: 3px solid #111 !important; outline-offset: 2px !important; box-shadow: 0 0 0 6px var(--sl-focus) !important; }`,
  },
  "non-colour-cues": {
    id: "non-colour-cues",
    name: "Non-colour cues",
    description: "Underlined links, distinct buttons, and text/shape markers for errors, required and current states.",
    mode: "accessibility",
    htmlFilters: [],
    features: [],
    variables: [],
    css: `a:not([role="button"]):not([class*="btn"]):not([class*="button"]) { text-decoration: underline !important; text-underline-offset: 0.18em !important; }
button, [role="button"], input[type="submit"], input[type="button"] { border: 2px solid currentColor !important; }
[aria-invalid="true"] { outline: 2px dashed currentColor !important; outline-offset: 2px !important; }
[aria-invalid="true"]::after { content: " ⚠" !important; }
[aria-current="page"], [aria-current="true"], [aria-selected="true"] { text-decoration: underline !important; text-decoration-thickness: 3px !important; font-weight: 700 !important; }
:disabled, [aria-disabled="true"] { opacity: 1 !important; text-decoration: line-through !important; cursor: not-allowed !important; }
label:has(+ :required)::after, label:has(+ [aria-required="true"])::after { content: " (required)" !important; }`,
  },
  "contrast-fix": {
    id: "contrast-fix",
    name: "Fix low contrast text",
    description: "Finds text below WCAG AA contrast (4.5:1, 3:1 large) and switches it to black or white. Re-checks as content loads.",
    mode: "accessibility",
    htmlFilters: [],
    features: ["contrast-fix"],
    variables: [],
    css: `[data-sl-contrast="dark"] { color: #111 !important; -webkit-text-fill-color: #111 !important; }
[data-sl-contrast="light"] { color: #fff !important; -webkit-text-fill-color: #fff !important; }`,
  },
};

export const CVD_LABELS: Record<CvdType, string> = {
  protanopia: "Protanopia (red-blind)",
  deuteranopia: "Deuteranopia (green-blind)",
  tritanopia: "Tritanopia (blue-blind)",
};

export function cvdPreset(type: CvdType): Preset {
  return {
    id: `cvd-${type}`,
    name: `Colour adjustment: ${type}`,
    description: `Recolours the page so colour differences lost with ${type} become visible. Approximate; not a medical tool.`,
    mode: "accessibility",
    htmlFilters: [`url(#${cvdFilterId(type)})`],
    features: [`cvd:${type}`],
    variables: [],
    css: "",
  };
}
