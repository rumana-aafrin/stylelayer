// Builds examples/design-system/eddie-ds.json: a StyleLayer manifest for the Eddie design system
// (Brad Frost Web), generated from Eddie's published npm packages on unpkg.
//
// Usage: npm run eddie:manifest   (optionally: -- 0.84.0 to pin another version)
//
// What it can include, and why:
// - Themes: Eddie's own token sets (bfw, bfw-dark), lifted verbatim from
//   @brad-frost-web/eddie-design-tokens. In Eddie they are scoped to a `.bfw` class;
//   StyleLayer applies them on :root instead.
// - Components: only Eddie classes that style ordinary light-DOM elements, from the
//   *-light-dom.css files Eddie ships (heading, primary nav, link list) and core/css/utilities.css.
//   Most Eddie components (ed-button, ed-card…) are web components whose styles live inside
//   their shadow DOM, so they can't be applied to a website's existing elements by adding
//   classes. They are left out rather than imitated.
// - Eddie's core/css/base.css is NOT loaded: it makes <body> a flex column, which breaks
//   the layout of most websites. eddie-adapter.css (written by StyleLayer, not part of Eddie)
//   applies only Eddie's body typography, colours and link colours from the same tokens.
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const version = process.argv[2] ?? "0.83.0";
const TOKENS = `https://unpkg.com/@brad-frost-web/eddie-design-tokens@${version}`;
const COMPONENTS = `https://unpkg.com/@brad-frost-web/eddie-web-components@${version}`;
const ADAPTER = "http://localhost:8788/eddie-adapter.css";
const out = fileURLToPath(new URL("../examples/design-system/eddie-ds.json", import.meta.url));

async function text(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.text();
}

/** Reads the single `.theme { --ed-…: …; }` block of an Eddie theme file. */
function tokensFrom(css, themeClass) {
  const start = css.indexOf(`.${themeClass} {`);
  if (start < 0) throw new Error(`no .${themeClass} block`);
  const block = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  const tokens = {};
  for (const m of block.matchAll(/(--ed-[A-Za-z0-9_-]+)\s*:\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
  return tokens;
}

/** Classes a stylesheet really defines, so the manifest can't list one that doesn't exist. */
const classesIn = (css, prefix) => new Set([...css.matchAll(new RegExp(`\\.(${prefix}[A-Za-z0-9_-]*)`, "g"))].map((m) => m[1]));

const stylesheets = [
  `${TOKENS}/bfw/css/fonts.css`,
  `${TOKENS}/core/css/utilities.css`,
  `${COMPONENTS}/components/heading/heading-light-dom.css`,
  `${COMPONENTS}/components/primary-nav/primary-nav-light-dom.css`,
  `${COMPONENTS}/components/link-list/link-list-light-dom.css`,
];

const [light, dark, utilities, heading, nav, linkList] = await Promise.all([
  text(`${TOKENS}/bfw/build/css/bfw.css`),
  text(`${TOKENS}/bfw-dark/build/css/bfw-dark.css`),
  text(stylesheets[1]),
  text(stylesheets[2]),
  text(stylesheets[3]),
  text(stylesheets[4]),
]);

const defined = new Set([...classesIn(utilities, "ed-u-"), ...classesIn(heading, "ed-c-"), ...classesIn(nav, "ed-c-"), ...classesIn(linkList, "ed-c-")]);
const variants = (base, names) => Object.fromEntries(names.filter((n) => defined.has(`${base}--${n}`)).map((n) => [n, [`${base}--${n}`]]));

const headingVariants = ["display-xl", "display-lg", "display-default", "display-fluid", "headline-lg", "headline-default", "headline-sm", "title-lg", "title-default", "title-sm", "label-lg", "label-default", "label-sm", "meta-default", "meta-sm", "body-lg", "body-default", "body-sm"];
const typographyUtilities = [...defined].filter((c) => c.startsWith("ed-u-theme-typography-")).sort();

const components = [
  {
    name: "Heading",
    description: "Eddie's ed-heading, light-DOM form. Gives a native h1–h6 Eddie's heading typography. The variant sets the type style independently of the heading level.",
    classes: { base: ["ed-c-heading"], variants: variants("ed-c-heading", headingVariants) },
    guidelines: "Apply only to h1–h6 elements. Page title: display-lg or display-default. Section headings: headline-default or headline-sm. Card or list titles: title-default or title-sm. Don't use body/label/meta variants on main headings.",
  },
  {
    name: "Primary nav",
    description: "Eddie's ed-primary-nav, light-DOM form: the site's main navigation container.",
    classes: { base: ["ed-c-primary-nav"], variants: variants("ed-c-primary-nav", ["vertical", "side-by-side", "size-sm"]) },
    guidelines: "Apply to the <nav> element of the site's main navigation only. Its list, items and links take Primary nav list / item / link.",
  },
  { name: "Primary nav list", description: "The <ul> inside Primary nav.", classes: { base: ["ed-c-primary-nav__list"], variants: {} }, guidelines: "Apply to the ul/ol directly inside the element mapped to Primary nav." },
  { name: "Primary nav item", description: "An <li> inside Primary nav list.", classes: { base: ["ed-c-primary-nav__item"], variants: variants("ed-c-primary-nav__item", ["highlight"]) }, guidelines: "Apply to li elements of the primary nav list. highlight: one call-to-action item at most." },
  { name: "Primary nav link", description: "The link inside a Primary nav item.", classes: { base: ["ed-c-primary-nav__link"], variants: {} }, guidelines: "Apply to the <a> inside each primary nav item." },
  {
    name: "Link list",
    description: "Eddie's ed-link-list, light-DOM form: a list of links (footer columns, secondary navigation, related links).",
    classes: { base: ["ed-c-link-list"], variants: variants("ed-c-link-list", ["condensed", "display", "horizontal", "knockout", "responsive", "secondary", "sm"]) },
    guidelines: "Apply to ul/ol elements whose items are mostly links, outside the primary navigation. knockout only on dark backgrounds.",
  },
  { name: "Link list item", description: "An <li> in a Link list.", classes: { base: ["ed-c-link-list__item"], variants: {} }, guidelines: "Apply to the li children of an element mapped to Link list." },
  { name: "Link list link", description: "The link inside a Link list item.", classes: { base: ["ed-c-link-list__link"], variants: {} }, guidelines: "Apply to the <a> inside each Link list item." },
  {
    name: "Typography utility",
    description: "Eddie's ed-u-theme-typography-* utility classes: apply one of the theme's type styles to any text element.",
    classes: { base: [], variants: Object.fromEntries(typographyUtilities.map((c) => [c.replace("ed-u-theme-typography-", ""), [c]])) },
    guidelines: "Use for text that isn't a heading: intro paragraphs (body-lg), captions and dates (meta-default), small labels and buttons' text (label-default). Pick exactly one variant.",
  },
  {
    name: "Brand text",
    description: "Eddie's ed-u-content-brand utility: colours text with the theme's brand colour.",
    classes: { base: ["ed-u-content-brand"], variants: {} },
    guidelines: "Sparingly, for short emphasised text such as a tagline or kicker. Never for body copy or links.",
  },
];

// Every class in the manifest must exist in Eddie's CSS.
for (const c of components) for (const cls of [...c.classes.base, ...Object.values(c.classes.variants).flat()]) {
  if (!defined.has(cls)) throw new Error(`${c.name}: class ${cls} not found in Eddie ${version}`);
}

const manifest = {
  name: "Eddie (Brad Frost Web)",
  version,
  stylesheets: [...stylesheets, ADAPTER],
  themes: [
    { name: "bfw", tokens: tokensFrom(light, "bfw") },
    { name: "bfw-dark", tokens: tokensFrom(dark, "bfw-dark") },
  ],
  components,
};

await writeFile(out, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Wrote ${out}`);
console.log(`Eddie ${version}: ${components.length} components, themes ${manifest.themes.map((t) => `${t.name} (${Object.keys(t.tokens).length} tokens)`).join(", ")}`);
