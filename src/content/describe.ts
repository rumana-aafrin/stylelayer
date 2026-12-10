/** Helpers for describing elements with stable, human-readable selectors. */
const STABLE_TOKEN = /^[A-Za-z_-][\w-]{0,40}$/;
/** Hashed/generated names (css-modules, styled-components, emotion) make poor selectors. */
const GENERATED = /(^css-|^sc-|^jsx-|^_|[0-9a-f]{5,}|__[a-z0-9]{4,}$|--[a-z0-9]{5,}$)/i;

export const stableClasses = (el: Element) =>
  Array.from(el.classList).filter((c) => STABLE_TOKEN.test(c) && !GENERATED.test(c) && !c.startsWith("sl-"));

export const stableId = (el: Element) => (el.id && STABLE_TOKEN.test(el.id) && !GENERATED.test(el.id) ? el.id : null);

/** Short signature like `nav#main.site-nav` (no uniqueness guarantee). */
export function signature(el: Element): string {
  const id = stableId(el);
  const classes = stableClasses(el).slice(0, 2).map((c) => `.${CSS.escape(c)}`).join("");
  return `${el.tagName.toLowerCase()}${id ? `#${CSS.escape(id)}` : ""}${classes}`;
}

/** Builds a selector that uniquely identifies `el`, preferring ids and stable classes. */
export function uniqueSelector(el: Element): string {
  const id = stableId(el);
  if (id && document.querySelectorAll(`#${CSS.escape(id)}`).length === 1) return `#${CSS.escape(id)}`;

  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node !== document.body && node !== document.documentElement && parts.length < 6) {
    const nid = stableId(node);
    if (nid && document.querySelectorAll(`#${CSS.escape(nid)}`).length === 1) {
      parts.unshift(`#${CSS.escape(nid)}`);
      break;
    }
    let part = signature(node);
    const parent: Element | null = node.parentElement;
    if (parent) {
      const same = Array.from(parent.children).filter((c) => c.tagName === node!.tagName);
      if (same.length > 1) part += `:nth-of-type(${same.indexOf(node) + 1})`;
    }
    parts.unshift(part);
    const candidate = parts.join(" > ");
    try {
      if (document.querySelectorAll(candidate).length === 1) return candidate;
    } catch {
      /* keep walking */
    }
    node = parent;
  }
  return parts.join(" > ");
}

/** Redacts things that look like personal data from short text samples. */
export function redact(text: string, max = 80): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/\b(?:\d[ -]?){8,}\b/g, "[number]")
    .slice(0, max);
}
