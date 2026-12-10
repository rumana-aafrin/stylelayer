/**
 * Owns the single <style> element StyleLayer injects. It never edits the site's own
 * stylesheets or markup; removing it restores the original page.
 *
 * - Re-attaches itself if a SPA rebuilds <head> (MutationObserver, scoped to <html>/<head>).
 * - Idempotent: one element per document, so repeated renders never duplicate CSS.
 * - If the page's Content-Security-Policy blocks inline <style>, falls back to a
 *   constructable stylesheet (CSSOM is not governed by style-src).
 */
const STYLE_ID = "stylelayer-style";

export class StyleEngine {
  private css = "";
  private el: HTMLStyleElement | null = null;
  private fallback: CSSStyleSheet | null = null;
  private observer: MutationObserver | null = null;
  usingFallback = false;

  apply(css: string): void {
    if (css === this.css && (this.el?.isConnected || this.usingFallback)) return;
    this.css = css;
    if (!css) return this.clear();

    // Remove strays from a previous injection of this script (e.g. after extension reload).
    document.querySelectorAll(`style#${STYLE_ID}`).forEach((n) => n !== this.el && n.remove());

    if (!this.el) {
      this.el = document.createElement("style");
      this.el.id = STYLE_ID;
    }
    this.el.textContent = css;
    this.attach();
    this.checkCsp();
    this.watch();
  }

  clear(): void {
    this.css = "";
    this.observer?.disconnect();
    this.observer = null;
    this.el?.remove();
    this.el = null;
    if (this.fallback) {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== this.fallback);
      this.fallback = null;
    }
    this.usingFallback = false;
  }

  private attach(): void {
    if (!this.el) return;
    const parent = document.head ?? document.documentElement;
    if (!parent) return;
    // Keep ours last so it wins cascade ties against site styles.
    if (this.el.parentNode !== parent || parent.lastElementChild !== this.el) parent.appendChild(this.el);
  }

  private checkCsp(): void {
    // A CSP-blocked inline style has no CSSOM sheet once connected.
    if (this.el?.isConnected && !this.el.sheet) {
      if (!this.fallback) {
        this.fallback = new CSSStyleSheet();
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, this.fallback];
      }
      this.fallback.replaceSync(this.css);
      this.usingFallback = true;
    } else if (this.usingFallback && this.fallback) {
      this.fallback.replaceSync(this.css);
    }
  }

  private watch(): void {
    if (this.observer) return;
    let queued = false;
    this.observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        if (!this.css || !this.el) return;
        const parent = document.head ?? document.documentElement;
        if (!this.el.isConnected || this.el.parentNode !== parent) this.attach();
      });
    });
    this.observer.observe(document.documentElement, { childList: true });
    const observeHead = () => document.head && this.observer?.observe(document.head, { childList: true });
    if (document.head) observeHead();
    else document.addEventListener("DOMContentLoaded", () => (observeHead(), this.attach()), { once: true });
  }
}
