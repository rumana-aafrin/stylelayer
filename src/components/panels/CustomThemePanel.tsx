import { useState } from "react";
import type { CustomTheme } from "../../transformations/presets";
import { contrastRatio, parseColor } from "../../accessibility/contrast";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { PanelShell } from "./PanelShell";

export function CustomThemePanel({ onBack, onApply }: { onBack: () => void; onApply: (theme: CustomTheme) => void }) {
  const [theme, setTheme] = useState<CustomTheme>({ accent: "#e0531f", background: "#fbfaf7", text: "#1c1b19", font: "system", radius: 8 });
  const bg = parseColor(theme.background);
  const fg = parseColor(theme.text);
  const ratio = bg && fg ? contrastRatio(fg, bg) : null;

  const color = (key: "accent" | "background" | "text", label: string) => (
    <label className="flex items-center justify-between gap-2 text-xs">
      <span className="text-ink-2">{label}</span>
      <span className="flex items-center gap-2">
        <code className="text-[11px] text-ink-3">{theme[key]}</code>
        <input type="color" value={theme[key]} onChange={(e) => setTheme({ ...theme, [key]: e.target.value })} className="h-7 w-9 cursor-pointer rounded border border-line" />
      </span>
    </label>
  );

  return (
    <PanelShell title="Custom theme" description="Pick your own colours, type and corners. Applied instantly, no AI needed." onBack={onBack}>
      <Card className="space-y-3 p-3">
        {color("background", "Background")}
        {color("text", "Text")}
        {color("accent", "Accent")}
        <label className="flex items-center justify-between gap-2 text-xs">
          <span className="text-ink-2">Typeface</span>
          <select value={theme.font} onChange={(e) => setTheme({ ...theme, font: e.target.value as CustomTheme["font"] })} className="h-8 rounded-lg border border-line bg-surface px-2 text-xs">
            <option value="system">System sans</option>
            <option value="serif">Serif</option>
            <option value="rounded">Rounded</option>
            <option value="mono">Monospace</option>
          </select>
        </label>
        <label className="block space-y-1 text-xs">
          <span className="flex justify-between text-ink-2">
            Corner radius <span className="text-ink-3">{theme.radius}px</span>
          </span>
          <input type="range" min={0} max={24} value={theme.radius} onChange={(e) => setTheme({ ...theme, radius: Number(e.target.value) })} className="w-full accent-ink" />
        </label>
        {ratio !== null && (
          <p className={`text-[11px] ${ratio >= 4.5 ? "text-ok" : "text-danger"}`}>
            Text contrast {ratio.toFixed(2)}:1 {ratio >= 7 ? "(AAA)" : ratio >= 4.5 ? "(AA)" : "(below WCAG AA 4.5:1)"}
          </p>
        )}
      </Card>
      <Button variant="primary" className="w-full" onClick={() => onApply(theme)}>
        Apply theme
      </Button>
    </PanelShell>
  );
}
