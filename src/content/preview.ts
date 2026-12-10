/** Temporary, unsaved preview styles (picker staging, focus-mode hover). Never persisted. */
import { checkSelector, selectorParses } from "../lib/selectors";
import { compileOperations } from "../transformations/operations";
import type { OperationKind } from "../types";

const PREVIEW_ID = "stylelayer-preview";

export function setPreview(operations: { op: OperationKind; selector: string }[]): number {
  const valid = operations.filter((o) => checkSelector(o.selector).ok && selectorParses(o.selector));
  let el = document.getElementById(PREVIEW_ID) as HTMLStyleElement | null;
  if (valid.length === 0) {
    el?.remove();
    return 0;
  }
  if (!el) {
    el = document.createElement("style");
    el.id = PREVIEW_ID;
  }
  el.textContent = compileOperations(valid);
  (document.head ?? document.documentElement).appendChild(el);
  return valid.reduce((n, o) => n + document.querySelectorAll(o.selector).length, 0);
}

export const clearPreview = () => document.getElementById(PREVIEW_ID)?.remove();
