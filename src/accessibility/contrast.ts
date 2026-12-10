/** WCAG 2.x contrast maths. Pure functions, unit-tested. */
export type Rgba = [number, number, number, number];

export function parseColor(input: string): Rgba | null {
  const m = input.trim().match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
  if (m) {
    let a = m[4] === undefined ? 1 : m[4].endsWith("%") ? Number(m[4].slice(0, -1)) / 100 : Number(m[4]);
    if (Number.isNaN(a)) a = 1;
    return [Number(m[1]), Number(m[2]), Number(m[3]), a];
  }
  const hex = input.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1]!.length === 3 ? hex[1]!.split("").map((c) => c + c).join("") : hex[1]!;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  return null;
}

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export function relativeLuminance([r, g, b]: Rgba | [number, number, number]): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: Rgba | [number, number, number], b: Rgba | [number, number, number]): number {
  const [l1, l2] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Alpha-composite a (possibly translucent) colour over an opaque background. */
export function blend(top: Rgba, bottom: [number, number, number]): [number, number, number] {
  const a = top[3];
  return [top[0] * a + bottom[0] * (1 - a), top[1] * a + bottom[1] * (1 - a), top[2] * a + bottom[2] * (1 - a)];
}

/** WCAG large text: ≥ 24px, or ≥ 18.66px (14pt) bold. */
export function isLargeText(fontSizePx: number, fontWeight: number): boolean {
  return fontSizePx >= 24 || (fontSizePx >= 18.66 && fontWeight >= 700);
}

export function meetsAA(ratio: number, large: boolean): boolean {
  return ratio >= (large ? 3 : 4.5);
}

/** The better of black or white text on a background. */
export function bestTextColor(bg: [number, number, number]): "dark" | "light" {
  return contrastRatio([17, 17, 17], bg) >= contrastRatio([255, 255, 255], bg) ? "dark" : "light";
}
