import { useState } from "react";
import { PRESETS } from "../../transformations/presets";
import type { DistractionCandidate, Transformation } from "../../types";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Spinner } from "../ui/Spinner";
import { PanelShell } from "./PanelShell";

interface Props {
  active: Transformation[];
  onBack: () => void;
  detect: () => Promise<DistractionCandidate[]>;
  preview: (selectors: string[]) => void;
  clearPreview: () => void;
  onHide: (items: DistractionCandidate[]) => Promise<void>;
  onPreset: (presetId: string) => void;
  onPick: () => void;
}

export function FocusPanel({ active, onBack, detect, preview, clearPreview, onHide, onPreset, onPick }: Props) {
  const [items, setItems] = useState<DistractionCandidate[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const adsOn = active.some((t) => t.presetId === "hide-ads");

  const scan = async () => {
    setLoading(true);
    try {
      const found = await detect();
      setItems(found);
      setSelected(new Set(found.filter((f) => f.reason !== "Sidebar").map((f) => f.selector)));
    } finally {
      setLoading(false);
    }
  };

  const toggle = (sel: string) => {
    const next = new Set(selected);
    if (next.has(sel)) next.delete(sel);
    else next.add(sel);
    setSelected(next);
  };

  return (
    <PanelShell title="Focus mode" description="Hide the things that pull your attention. You choose what goes; nothing is removed from the page and everything can be undone." onBack={onBack}>
      <Card className="flex items-center gap-3 p-3">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium">{PRESETS["hide-ads"]!.name}</p>
          <p className="text-[11px] text-ink-3">{PRESETS["hide-ads"]!.description}</p>
        </div>
        <Button size="sm" disabled={adsOn} onClick={() => onPreset("hide-ads")}>
          {adsOn ? "On" : "Turn on"}
        </Button>
      </Card>

      <Card className="space-y-2 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-medium">Detected distractions</p>
          <Button size="sm" onClick={() => void scan()} disabled={loading}>
            {loading ? <Spinner /> : null}
            {items ? "Scan again" : "Scan page"}
          </Button>
        </div>
        {items && items.length === 0 && <p className="text-xs text-ink-3">Nothing obvious found. Use "Select elements" to hide things yourself.</p>}
        {items && items.length > 0 && (
          <>
            <ul className="max-h-64 space-y-1 overflow-auto" onMouseLeave={clearPreview}>
              {items.map((item) => (
                <li key={item.selector}>
                  <label
                    className="flex cursor-pointer items-start gap-2 rounded-lg p-1.5 hover:bg-subtle"
                    onMouseEnter={() => preview([item.selector])}
                    onFocus={() => preview([item.selector])}
                  >
                    <input type="checkbox" className="mt-0.5 accent-ink" checked={selected.has(item.selector)} onChange={() => toggle(item.selector)} />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium">{item.label}</span>
                      <span className="block truncate text-[11px] text-ink-3">
                        {item.reason} · <code>{item.selector}</code>
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-ink-3">Hover an item to preview hiding it.</p>
            <Button
              variant="primary"
              size="sm"
              className="w-full"
              disabled={selected.size === 0}
              onClick={() => void onHide(items.filter((i) => selected.has(i.selector))).then(() => setItems(null))}
            >
              Hide {selected.size} selected
            </Button>
          </>
        )}
      </Card>

      <Card className="flex items-center gap-3 p-3">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium">Select elements</p>
          <p className="text-[11px] text-ink-3">Point at anything on the page to hide, simplify or restyle it.</p>
        </div>
        <Button size="sm" onClick={onPick}>
          Select
        </Button>
      </Card>
    </PanelShell>
  );
}
