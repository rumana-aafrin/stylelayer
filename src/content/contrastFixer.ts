/**
 * Finds text below WCAG AA contrast and marks it with data-sl-contrast="dark|light";
 * the accessibility preset's CSS then forces a readable colour. Bounded work:
 * at most MAX_ELEMENTS text elements per pass, re-run (debounced) on DOM changes.
 */
import { bestTextColor, blend, contrastRatio, isLargeText, meetsAA, parseColor } from "../accessibility/contrast";

const ATTR = "data-sl-contrast";
const MAX_ELEMENTS = 2500;

function effectiveBackground(el: Element): [number, number, number] {
  const layers = [];
  for (let node: Element | null = el; node; node = node.parentElement) {
    const c = parseColor(getComputedStyle(node).backgroundColor);
    if (c && c[3] > 0) {
      layers.push(c);
      if (c[3] >= 1) break;
    }
  }
  let base: [number, number, number] = [255, 255, 255];
  for (const layer of layers.reverse()) base = blend(layer, base);
  return base;
}

function hasOwnText(el: Element): boolean {
  for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE && n.textContent!.trim().length > 1) return true;
  return false;
}

export class ContrastFixer {
  private active = false;
  fixed = 0;

  run(): void {
    this.active = true;
    this.pass();
  }

  rerunIfActive(): void {
    if (this.active) this.pass();
  }

  clear(): void {
    this.active = false;
    this.fixed = 0;
    document.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR));
  }

  private pass(): void {
    if (!document.body) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    let seen = 0;
    let fixed = 0;
    for (let node = walker.nextNode() as Element | null; node && seen < MAX_ELEMENTS; node = walker.nextNode() as Element | null) {
      if (node.closest("script,style,svg,noscript,#stylelayer-picker-host")) continue;
      if (!hasOwnText(node)) continue;
      seen++;
      if (node.hasAttribute(ATTR)) {
        fixed++;
        continue;
      }
      const style = getComputedStyle(node);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const fg = parseColor(style.color);
      if (!fg) continue;
      const bg = effectiveBackground(node);
      const ratio = contrastRatio(blend(fg, bg), bg);
      if (!meetsAA(ratio, isLargeText(parseFloat(style.fontSize), Number(style.fontWeight) || 400))) {
        node.setAttribute(ATTR, bestTextColor(bg));
        fixed++;
      }
    }
    this.fixed = fixed;
  }
}
