/**
 * Reversible runtime DOM changes that CSS alone cannot express:
 * - design-system component classes added to mapped elements,
 * - the inline SVG filter used for colour-vision compensation,
 * - data attributes marking low-contrast text for the contrast fixer.
 *
 * Every change is recorded and fully reverted by clear(). New nodes from dynamic
 * content (SPAs, infinite scroll, lazy loading) are handled by a debounced observer.
 * Never removes nodes, never touches text, attributes the site uses, or event handlers.
 */
import { cvdFilterId, feColorMatrixValues } from "../accessibility/cvd";
import { selectorParses } from "../lib/selectors";
import type { ClassMapping, CvdType, RuntimeFeature } from "../types";
import { ContrastFixer } from "./contrastFixer";

const SVG_NS = "http://www.w3.org/2000/svg";
const SVG_ID = "stylelayer-filters";
const ADDED_ATTR = "data-sl-classes";

export class DomEngine {
  private mappings: ClassMapping[] = [];
  private cvd: CvdType[] = [];
  private touched = new Set<Element>();
  private observer: MutationObserver | null = null;
  private timer: number | undefined;
  readonly contrast = new ContrastFixer();
  appliedMappings = 0;

  apply(mappings: ClassMapping[], features: RuntimeFeature[]): void {
    this.mappings = mappings.filter((m) => selectorParses(m.selector));
    this.cvd = features.filter((f): f is `cvd:${CvdType}` => f.startsWith("cvd:")).map((f) => f.slice(4) as CvdType);
    const contrastOn = features.includes("contrast-fix");

    this.revertClasses();
    this.applyClasses();
    this.syncFilters();
    if (contrastOn) this.contrast.run();
    else this.contrast.clear();

    const needsObserver = this.mappings.length > 0 || contrastOn;
    if (needsObserver) this.observe();
    else this.disconnect();
  }

  clear(): void {
    this.disconnect();
    this.revertClasses();
    this.mappings = [];
    this.cvd = [];
    this.syncFilters();
    this.contrast.clear();
  }

  private applyClasses(root: ParentNode = document): void {
    let count = 0;
    for (const m of this.mappings) {
      for (const el of root.querySelectorAll(m.selector)) {
        const added = m.classes.filter((c) => !el.classList.contains(c));
        if (added.length === 0) continue;
        el.classList.add(...added);
        const prev = el.getAttribute(ADDED_ATTR);
        el.setAttribute(ADDED_ATTR, [prev, ...added].filter(Boolean).join(" "));
        this.touched.add(el);
        count++;
      }
    }
    this.appliedMappings = root === document ? count : this.appliedMappings + count;
  }

  private revertClasses(): void {
    for (const el of this.touched) {
      const added = (el.getAttribute(ADDED_ATTR) ?? "").split(" ").filter(Boolean);
      if (added.length) el.classList.remove(...added);
      el.removeAttribute(ADDED_ATTR);
    }
    this.touched.clear();
    this.appliedMappings = 0;
  }

  private syncFilters(): void {
    document.getElementById(SVG_ID)?.remove();
    if (this.cvd.length === 0) return;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.id = SVG_ID;
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden");
    for (const type of this.cvd) {
      const filter = document.createElementNS(SVG_NS, "filter");
      filter.id = cvdFilterId(type);
      filter.setAttribute("color-interpolation-filters", "linearRGB");
      const matrix = document.createElementNS(SVG_NS, "feColorMatrix");
      matrix.setAttribute("type", "matrix");
      matrix.setAttribute("values", feColorMatrixValues(type));
      filter.appendChild(matrix);
      svg.appendChild(filter);
    }
    const mount = () => (document.body ?? document.documentElement).appendChild(svg);
    if (document.body) mount();
    else document.addEventListener("DOMContentLoaded", mount, { once: true });
  }

  private observe(): void {
    if (this.observer) return;
    this.observer = new MutationObserver((records) => {
      // Ignore our own attribute writes.
      if (records.every((r) => r.type === "attributes")) return;
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => {
        this.applyClasses();
        if (!document.getElementById(SVG_ID) && this.cvd.length) this.syncFilters();
        this.contrast.rerunIfActive();
      }, 400);
    });
    this.observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  private disconnect(): void {
    this.observer?.disconnect();
    this.observer = null;
    window.clearTimeout(this.timer);
  }
}
