/**
 * Focus mode detector: proposes distracting elements. Nothing is hidden here;
 * the side panel shows the list and the user approves each item.
 */
import { AD_IFRAME_HOSTS, DISTRACTION_PATTERNS, ESSENTIAL_SELECTOR } from "../focus-mode/rules";
import type { DistractionCandidate } from "../types";
import { redact, uniqueSelector } from "./describe";

const MAX = 25;

function isEssential(el: Element): boolean {
  return el.matches(ESSENTIAL_SELECTOR) || !!el.querySelector(ESSENTIAL_SELECTOR);
}

function isVisible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 20 || r.height < 20) return false;
  const s = getComputedStyle(el);
  return s.display !== "none" && s.visibility !== "hidden" && Number(s.opacity) > 0.05;
}

function label(el: Element): string {
  const aria = el.getAttribute("aria-label");
  const text = redact((el as HTMLElement).innerText ?? "", 50);
  return aria ? redact(aria, 50) : text || `<${el.tagName.toLowerCase()}>`;
}

export function detectDistractions(): DistractionCandidate[] {
  const found = new Map<Element, string>();
  const add = (el: Element, reason: string) => {
    if (found.size >= MAX * 2 || found.has(el) || isEssential(el) || !isVisible(el)) return;
    // Prefer the outermost match: skip if an ancestor is already listed.
    for (const existing of found.keys()) if (existing.contains(el)) return;
    found.set(el, reason);
  };

  for (const el of document.querySelectorAll("body [class], body [id]")) {
    const hay = `${typeof el.className === "string" ? el.className : ""} ${el.id}`;
    const hit = DISTRACTION_PATTERNS.find((p) => p.re.test(hay));
    if (hit) add(el, hit.reason);
  }
  for (const frame of document.querySelectorAll("iframe")) {
    if (AD_IFRAME_HOSTS.test(frame.src)) add(frame, "Ad network iframe");
  }
  // Fixed/sticky overlays covering a large part of the viewport.
  const vw = innerWidth * innerHeight;
  for (const el of document.querySelectorAll("body div, body section, body aside")) {
    const s = getComputedStyle(el);
    if ((s.position === "fixed" || s.position === "sticky") && Number(s.zIndex) >= 10) {
      const r = el.getBoundingClientRect();
      if ((r.width * r.height) / vw > 0.3 && !el.matches("header, nav, [role='banner'], [role='navigation']")) add(el, "Large fixed overlay");
    }
  }
  for (const aside of document.querySelectorAll("aside, [role='complementary']")) add(aside, "Sidebar");

  return [...found.entries()].slice(0, MAX).map(([el, reason]) => {
    const selector = uniqueSelector(el);
    return { selector, reason, label: label(el), count: document.querySelectorAll(selector).length };
  });
}
