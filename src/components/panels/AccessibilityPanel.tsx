import { useState } from "react";
import { ACCESSIBILITY_PRESETS, CVD_LABELS, cvdPreset } from "../../accessibility/presets";
import type { CvdType, Transformation } from "../../types";
import { CVD_TYPES } from "../../types";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { PanelShell } from "./PanelShell";

interface Props {
  active: Transformation[];
  busy: boolean;
  onBack: () => void;
  onPreset: (presetId: string) => void;
  onCvd: (type: CvdType) => void;
  onDescribe: (prompt: string) => void;
}

export function AccessibilityPanel({ active, busy, onBack, onPreset, onCvd, onDescribe }: Props) {
  const activeIds = new Set(active.map((t) => t.presetId).filter(Boolean));
  const [cvd, setCvd] = useState<CvdType>("protanopia");
  const [needs, setNeeds] = useState("");

  return (
    <PanelShell
      title="Accessibility"
      description="Adjust this site to how you read and see. These tools improve things; they don't make a site fully WCAG-compliant."
      onBack={onBack}
    >
      <div className="space-y-2">
        {Object.values(ACCESSIBILITY_PRESETS).map((p) => (
          <Card key={p.id} className="flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium">{p.name}</p>
              <p className="text-[11px] leading-4 text-ink-3">{p.description}</p>
            </div>
            <Button size="sm" disabled={activeIds.has(p.id)} onClick={() => onPreset(p.id)}>
              {activeIds.has(p.id) ? "On" : "Turn on"}
            </Button>
          </Card>
        ))}
      </div>

      <Card className="space-y-2 p-3">
        <p className="text-[13px] font-medium">Colour vision</p>
        <p className="text-[11px] leading-4 text-ink-3">Recolours the page so differences you'd otherwise miss stand out. Pair with "Non-colour cues" so status never relies on colour alone.</p>
        <div className="flex gap-2">
          <select
            aria-label="Colour vision type"
            value={cvd}
            onChange={(e) => setCvd(e.target.value as CvdType)}
            className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 text-xs"
          >
            {CVD_TYPES.map((t) => (
              <option key={t} value={t}>
                {CVD_LABELS[t]}
              </option>
            ))}
          </select>
          <Button size="sm" className="h-8" disabled={activeIds.has(`cvd-${cvd}`)} onClick={() => onCvd(cvd)}>
            Apply
          </Button>
        </div>
        <p className="text-[11px] text-ink-3">{cvdPreset(cvd).description}</p>
      </Card>

      <Card className="space-y-2 p-3">
        <p className="text-[13px] font-medium">Describe your needs (AI)</p>
        <textarea
          aria-label="Describe your accessibility needs"
          value={needs}
          onChange={(e) => setNeeds(e.target.value)}
          rows={2}
          placeholder="e.g. I have protanopia and find small grey text hard to read"
          className="w-full resize-none rounded-lg border border-line bg-surface px-2.5 py-2 text-xs focus:border-ink-3 focus:outline-none"
        />
        <Button variant="primary" size="sm" disabled={busy || needs.trim().length < 3} onClick={() => onDescribe(needs.trim())}>
          Adapt this site
        </Button>
      </Card>
    </PanelShell>
  );
}
