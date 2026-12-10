/**
 * Protects essential functionality from automatic hiding/dimming. AI- and
 * preset-generated operations that would hide main content, forms, inputs, search
 * or the page heading are blocked. Operations the user created by explicitly
 * picking an element (source "manual"/"focus") are trusted: the user chose them.
 */
import { ESSENTIAL_SELECTOR } from "../focus-mode/rules";
import { selectorParses } from "../lib/selectors";
import type { ElementOperation, Transformation } from "../types";

const DESTRUCTIVE = new Set(["hide", "dim"]);
const MAX_MATCH_SHARE = 0.4;

export function createGuard() {
  const cache = new Map<string, string | null>();
  let textLength = 0;

  const reset = () => {
    cache.clear();
    textLength = document.body?.innerText.length ?? 0;
  };

  /** Returns a reason when the op must be blocked, otherwise null. */
  const check = (op: ElementOperation, t: Transformation): string | null => {
    if (!selectorParses(op.selector)) return "invalid selector";
    if (!DESTRUCTIVE.has(op.op) || t.source === "manual" || t.source === "focus") return null;
    const key = `${op.op}|${op.selector}`;
    if (cache.has(key)) return cache.get(key)!;

    let reason: string | null = null;
    const matches = Array.from(document.querySelectorAll(op.selector)).slice(0, 500);
    for (const el of matches) {
      if (el.matches(ESSENTIAL_SELECTOR) || el.querySelector(ESSENTIAL_SELECTOR)) {
        reason = "would hide essential content (main content, forms, inputs or heading)";
        break;
      }
    }
    if (!reason && textLength > 0) {
      const hidden = matches.reduce((n, el) => n + ((el as HTMLElement).innerText?.length ?? 0), 0);
      if (hidden / textLength > MAX_MATCH_SHARE) reason = "would hide most of the page's text";
    }
    cache.set(key, reason);
    return reason;
  };

  return { reset, check };
}
