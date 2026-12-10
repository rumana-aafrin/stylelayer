/**
 * Builds the sanitised page representation sent to the AI: structure and style
 * hints only. Never reads form values, password fields, cookies, storage, or long
 * body text. Text samples are short and redacted (emails / long numbers removed).
 */
import type { InventoryItem, InventoryKind, PageContext } from "../types";
import { redact, signature, uniqueSelector } from "./describe";

const MAX_ELEMENTS_SCANNED = 3000;

function colorScheme(bg: string): PageContext["colorScheme"] {
  const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
  if (!m) return "unknown";
  if (m[4] !== undefined && Number(m[4]) === 0) return "light";
  const lum = 0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3]);
  return lum < 128 ? "dark" : "light";
}

const sampleText = (el: Element) => (el.matches("input,textarea,select") ? "" : redact((el as HTMLElement).innerText ?? el.textContent ?? "", 60));

function inventoryItem(kind: InventoryKind, els: Element[], selector?: string): InventoryItem | null {
  const first = els[0];
  if (!first) return null;
  return { kind, selector: selector ?? uniqueSelector(first), count: els.length, sample: sampleText(first) };
}

function buildInventory(): InventoryItem[] {
  const items: (InventoryItem | null)[] = [];
  const q = (s: string) => Array.from(document.querySelectorAll(s));

  items.push(inventoryItem("header", q("body > header, header[role='banner'], [role='banner'], body > div > header").slice(0, 1)));
  for (const nav of q("nav, [role='navigation']").slice(0, 3)) items.push(inventoryItem("nav", [nav]));
  const main = document.querySelector("main, [role='main']");
  const firstSection = main?.querySelector(":scope > section, :scope > div") ?? document.querySelector("[class*='hero' i]");
  if (firstSection) items.push(inventoryItem("hero", [firstSection]));
  for (const f of q("form").slice(0, 3)) items.push(inventoryItem("form", [f]));
  for (const footer of q("footer, [role='contentinfo']").slice(-1)) items.push(inventoryItem("footer", [footer]));

  // Repeated patterns: group by signature, keep the biggest groups of siblings.
  const groups = new Map<string, Element[]>();
  const all = Array.from(document.querySelectorAll("body *:not(script):not(style):not(svg *)")).slice(0, MAX_ELEMENTS_SCANNED);
  for (const el of all) {
    if (el.classList.length === 0) continue;
    const sig = signature(el);
    if (!sig.includes(".")) continue;
    const list = groups.get(sig) ?? [];
    list.push(el);
    groups.set(sig, list);
  }
  const ranked = [...groups.entries()].filter(([, els]) => els.length >= 3).sort((a, b) => b[1].length - a[1].length);
  for (const [sig, els] of ranked.slice(0, 25)) {
    const el = els[0]!;
    const kind: InventoryKind = el.matches("button, [role='button'], input[type='submit'], a[class*='btn' i], a[class*='button' i]")
      ? "button"
      : el.matches("a")
        ? "link"
        : el.matches("input, select, textarea")
          ? "input"
          : el.matches("section")
            ? "section"
            : /card|tile|item|product|teaser/i.test(el.className)
              ? "card"
              : "repeated";
    items.push(inventoryItem(kind, els, sig));
  }
  // Buttons without classes are common; include tag-level groups.
  const buttons = q("button, [role='button'], input[type='submit']");
  if (buttons.length) items.push(inventoryItem("button", buttons, "button, [role='button'], input[type='submit']"));
  return items.filter((i): i is InventoryItem => i !== null).slice(0, 60);
}

export function collectPageContext(): PageContext {
  const body = document.body ?? document.documentElement;
  const style = getComputedStyle(body);

  const landmarks = Array.from(document.querySelectorAll("header, nav, main, aside, footer, [role=banner], [role=navigation], [role=main], [role=complementary], [role=contentinfo]"))
    .slice(0, 20)
    .map(signature);

  const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
    .map((h) => `${h.tagName.toLowerCase()}: ${redact(h.textContent ?? "", 80)}`)
    .filter((h) => !h.endsWith(": "))
    .slice(0, 12);

  const counts = new Map<string, number>();
  const els = document.querySelectorAll("body *:not(script):not(style):not(noscript):not(svg *)");
  for (let i = 0; i < Math.min(els.length, MAX_ELEMENTS_SCANNED); i++) {
    const el = els[i]!;
    if (el.classList.length === 0 && !el.id) continue;
    const key = signature(el);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const structure = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([sel, n]) => `${sel} (${n})`);

  return {
    url: location.origin + location.pathname, // no query string or hash: they often carry tokens
    title: redact(document.title, 120),
    lang: document.documentElement.lang || "unknown",
    colorScheme: colorScheme(style.backgroundColor),
    baseStyles: {
      background: style.backgroundColor,
      color: style.color,
      fontFamily: style.fontFamily.slice(0, 120),
      fontSize: style.fontSize,
    },
    landmarks,
    headings,
    structure,
    inventory: buildInventory(),
  };
}
