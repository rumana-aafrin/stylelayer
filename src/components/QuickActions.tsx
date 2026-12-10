export type QuickAction = "minimalist" | "dark" | "accessibility" | "focus" | "large-type" | "custom-theme" | "geocities" | "design-system";

const ACTIONS: { id: QuickAction; label: string; hint: string; icon: string; opens?: boolean }[] = [
  { id: "minimalist", label: "Minimalist", hint: "Scandinavian calm", icon: "◻" },
  { id: "dark", label: "Dark mode", hint: "Easy on the eyes", icon: "◐" },
  { id: "accessibility", label: "Accessibility", hint: "Contrast, motion, CVD", icon: "◎", opens: true },
  { id: "focus", label: "Focus mode", hint: "Hide distractions", icon: "◉", opens: true },
  { id: "large-type", label: "Larger typography", hint: "Bigger, airier text", icon: "Aa" },
  { id: "custom-theme", label: "Custom theme", hint: "Your colours & type", icon: "✦", opens: true },
  { id: "geocities", label: "90s GeoCities", hint: "Stars & Comic Sans", icon: "★" },
  { id: "design-system", label: "Design system", hint: "Rebuild (experimental)", icon: "▦", opens: true },
];

export function QuickActions({ onAction, disabled, activePresets }: { onAction: (a: QuickAction) => void; disabled: boolean; activePresets: Set<string> }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {ACTIONS.map((a) => {
        const presetId = a.id === "minimalist" ? "scandinavian" : a.id;
        const active = !a.opens && activePresets.has(presetId);
        return (
          <button
            key={a.id}
            type="button"
            disabled={disabled || active}
            onClick={() => onAction(a.id)}
            className={`group flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors disabled:cursor-not-allowed ${
              active ? "border-ink/30 bg-subtle" : "border-line bg-surface hover:border-line-strong hover:bg-subtle disabled:opacity-50"
            }`}
          >
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-[13px] font-semibold text-ink-2">
              {a.icon}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium">{a.label}</span>
              <span className="block truncate text-[11px] text-ink-3">{active ? "Active" : a.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
