/**
 * Manual element selection. Hover highlights, click selects, a small menu offers
 * allowlisted actions. Actions are previewed (unsaved) until "Save rule"; "Undo"
 * steps back through the staged actions. The UI lives in a closed shadow root.
 */
import type { BackgroundRequest, BackgroundResponses } from "../../lib/messages";
import { OPERATION_LABELS } from "../../transformations/operations";
import type { OperationKind } from "../../types";
import { uniqueSelector } from "../describe";
import { clearPreview, setPreview } from "../preview";
import { sendToExtension } from "../runtime";
import { PICKER_CSS } from "./styles";

const HOST_ID = "stylelayer-picker-host";
const ACTIONS: OperationKind[] = ["hide", "enlarge", "simplify", "readable"];

function send<M extends BackgroundRequest>(m: M): Promise<BackgroundResponses[M["type"]]> {
  return sendToExtension(m);
}

export class ElementPicker {
  private host: HTMLElement | null = null;
  private root: ShadowRoot | null = null;
  private box!: HTMLDivElement;
  private tag!: HTMLDivElement;
  private menu: HTMLDivElement | null = null;
  private selected: Element | null = null;
  private selector = "";
  private staged: { op: OperationKind; selector: string }[] = [];
  private onClose: () => void;

  constructor(onClose: () => void) {
    this.onClose = onClose;
  }

  get active() {
    return this.host !== null;
  }

  start(): void {
    if (this.host) return;
    this.host = document.createElement("div");
    this.host.id = HOST_ID;
    // Closed in production so page scripts cannot reach the picker UI; open only in the E2E build.
    this.root = this.host.attachShadow({ mode: __STYLELAYER_E2E__ ? "open" : "closed" });
    const style = document.createElement("style");
    style.textContent = PICKER_CSS;
    this.box = Object.assign(document.createElement("div"), { className: "box" });
    this.tag = Object.assign(document.createElement("div"), { className: "tag" });
    const bar = Object.assign(document.createElement("div"), { className: "bar" });
    bar.append("Click an element to change it · ");
    const kbd = document.createElement("kbd");
    kbd.textContent = "Esc";
    bar.append(kbd, " to exit");
    const exit = Object.assign(document.createElement("button"), { textContent: "Done", className: "ghost" });
    exit.addEventListener("click", () => this.stop());
    bar.append(exit);
    this.root.append(style, this.box, this.tag, bar);
    document.documentElement.appendChild(this.host);

    window.addEventListener("mousemove", this.onMove, true);
    window.addEventListener("click", this.onClick, true);
    window.addEventListener("keydown", this.onKey, true);
  }

  stop(): void {
    if (!this.host) return;
    window.removeEventListener("mousemove", this.onMove, true);
    window.removeEventListener("click", this.onClick, true);
    window.removeEventListener("keydown", this.onKey, true);
    this.host.remove();
    this.host = this.root = this.menu = null;
    this.selected = null;
    this.staged = [];
    clearPreview();
    void send({ type: "bg/pickerClosed" }).catch(() => undefined);
    this.onClose();
  }

  private isOwn(target: EventTarget | null): boolean {
    return target === this.host;
  }

  private highlight(el: Element): void {
    const r = el.getBoundingClientRect();
    Object.assign(this.box.style, { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
    this.tag.textContent = uniqueSelector(el);
    Object.assign(this.tag.style, { top: `${Math.max(0, r.top - 22)}px`, left: `${Math.max(0, r.left)}px` });
  }

  private onMove = (e: MouseEvent) => {
    if (this.menu || this.isOwn(e.target)) return;
    const el = e.target as Element;
    if (el && el !== document.documentElement && el !== document.body) this.highlight(el);
  };

  private onClick = (e: MouseEvent) => {
    if (this.isOwn(e.target)) return; // clicks inside our UI
    // Swallow the page click so links/buttons don't fire while selecting.
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (this.menu) {
      this.closeMenu();
      return;
    }
    const el = e.target as Element;
    if (!el || el === document.documentElement || el === document.body) return;
    this.select(el);
  };

  private onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    if (this.menu) this.closeMenu();
    else this.stop();
  };

  private select(el: Element): void {
    this.selected = el;
    this.selector = uniqueSelector(el);
    this.highlight(el);
    this.renderMenu();
  }

  private closeMenu(): void {
    this.menu?.remove();
    this.menu = null;
    this.selected = null;
    this.staged = [];
    clearPreview();
  }

  private button(text: string, onClick: () => void, className = ""): HTMLButtonElement {
    const b = Object.assign(document.createElement("button"), { textContent: text, className });
    b.type = "button";
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  private renderMenu(status?: { text: string; error?: boolean }): void {
    if (!this.root || !this.selected) return;
    this.menu?.remove();
    const menu = Object.assign(document.createElement("div"), { className: "menu" });
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-label", "StyleLayer element actions");

    const h = Object.assign(document.createElement("h3"), { textContent: "Change this element" });
    const sel = Object.assign(document.createElement("div"), { className: "sel", textContent: this.selector });
    const grid = Object.assign(document.createElement("div"), { className: "grid" });
    for (const op of ACTIONS) grid.append(this.button(OPERATION_LABELS[op], () => this.stage(op)));

    // Change appearance: natural-language change scoped to this element (AI).
    const aiRow = Object.assign(document.createElement("div"), { className: "row" });
    const input = Object.assign(document.createElement("input"), { placeholder: "Change appearance…", maxLength: 300 });
    input.setAttribute("aria-label", "Describe how this element should look");
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") void this.aiChange(input.value);
    });
    aiRow.append(input, this.button("Go", () => void this.aiChange(input.value)));
    aiRow.lastElementChild!.setAttribute("style", "flex:0 0 auto");

    const staged = Object.assign(document.createElement("div"), { className: "staged" });
    staged.textContent = this.staged.length ? `Preview: ${this.staged.map((s) => OPERATION_LABELS[s.op]).join(" → ")}` : "Pick an action to preview it.";

    const scope = document.createElement("select");
    scope.setAttribute("aria-label", "Save for");
    scope.append(new Option("Whole site", "domain"), new Option("This page only", "page"));
    const saveRow = Object.assign(document.createElement("div"), { className: "row" });
    saveRow.append(
      this.button("Undo", () => this.undoStage()),
      this.button("Save rule", () => void this.save(scope.value as "domain" | "page"), "primary"),
    );
    const scopeRow = Object.assign(document.createElement("div"), { className: "row" });
    scopeRow.append(scope);

    menu.append(h, sel, grid, aiRow, staged, scopeRow, saveRow);
    if (status) menu.append(Object.assign(document.createElement("div"), { className: `status${status.error ? " err" : ""}`, textContent: status.text }));
    menu.addEventListener("click", (e) => e.stopPropagation());

    const r = this.selected.getBoundingClientRect();
    const top = Math.min(innerHeight - 330, Math.max(8, r.bottom + 8));
    const left = Math.min(innerWidth - 276, Math.max(8, r.left));
    Object.assign(menu.style, { top: `${top}px`, left: `${left}px` });
    this.root.append(menu);
    this.menu = menu;
  }

  private stage(op: OperationKind): void {
    this.staged.push({ op, selector: this.selector });
    setPreview(this.staged);
    this.renderMenu();
  }

  private undoStage(): void {
    this.staged.pop();
    setPreview(this.staged);
    this.renderMenu(this.staged.length ? undefined : { text: "Back to the original element." });
  }

  private async save(scope: "domain" | "page"): Promise<void> {
    if (this.staged.length === 0) return this.renderMenu({ text: "Choose an action first.", error: true });
    const label = (this.selected as HTMLElement | null)?.innerText?.trim().slice(0, 40) || this.selector;
    const res = await send({ type: "bg/pickerSaveRule", operations: this.staged, label, scope }).catch((e: Error) => ({ ok: false as const, error: e.message }));
    if (res.ok) {
      this.staged = [];
      clearPreview(); // the saved rule is now rendered from storage
      this.renderMenu({ text: "Saved. Undo it any time from the side panel." });
    } else this.renderMenu({ text: res.error, error: true });
  }

  private async aiChange(prompt: string): Promise<void> {
    if (prompt.trim().length < 3) return;
    this.renderMenu({ text: "Asking AI…" });
    const res = await send({ type: "bg/pickerAiChange", selector: this.selector, prompt: prompt.trim() }).catch((e: Error) => ({ message: e.message, stage: "failed" as const }));
    this.renderMenu({ text: res.message, error: res.stage === "failed" });
  }
}
