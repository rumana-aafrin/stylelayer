import type { ElementOperation, OperationKind } from "../types";

/**
 * The allowlisted element operations and the CSS each compiles to.
 * Operations never remove nodes, rewrite markup or attach handlers, so links,
 * forms and scripts keep working, and removing the stylesheet fully reverts them.
 */
const DECLARATIONS: Record<OperationKind, string> = {
  hide: "display: none !important;",
  dim: "opacity: 0.35 !important; filter: grayscale(1) !important;",
  emphasize: "box-shadow: 0 0 0 3px var(--sl-emphasis, #f59e0b) !important; border-radius: 4px !important;",
  enlarge: "font-size: 1.25em !important; line-height: 1.5 !important;",
  simplify:
    "background: transparent !important; background-image: none !important; box-shadow: none !important; border-color: transparent !important; text-shadow: none !important;",
  readable:
    "font-size: max(1.0625rem, 1em) !important; line-height: 1.7 !important; letter-spacing: 0.01em !important; max-width: 72ch !important;",
};

export const OPERATION_LABELS: Record<OperationKind, string> = {
  hide: "Hide",
  dim: "Dim",
  emphasize: "Emphasise",
  enlarge: "Increase size",
  simplify: "Simplify",
  readable: "Make more readable",
};

export function compileOperations(operations: Pick<ElementOperation, "op" | "selector">[]): string {
  return operations.map((o) => `${o.selector} { ${DECLARATIONS[o.op]} }`).join("\n");
}
