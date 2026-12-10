import { useState } from "react";
import type { Settings, Transformation } from "../../types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { PanelShell } from "./PanelShell";

interface Props {
  settings: Settings;
  existing: Transformation | null;
  busy: boolean;
  onBack: () => void;
  onOpenSettings: () => void;
  onRebuild: (prompt: string, replaceId?: string) => void;
  onTheme: (t: Transformation, theme: string) => void;
}

/**
 * Experimental. Maps page elements to real components of a configured design system
 * (manifest or MCP) and adds those components' classes to the existing elements, so
 * links, forms and scripts keep working. Elements that can't be mapped confidently
 * keep their original appearance.
 */
export function DesignSystemPanel({ settings, existing, busy, onBack, onOpenSettings, onRebuild, onTheme }: Props) {
  const [prompt, setPrompt] = useState("");
  const ds = settings.designSystem;
  const configured = ds.source !== "none";
  const payload = existing?.designSystem;

  return (
    <PanelShell
      title="Design system redesign"
      description="Rebuild this page with your design system's real components, not just a colour skin. Experimental."
      onBack={onBack}
    >
      <Card className="space-y-2 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-medium">Source</p>
          <Badge tone={configured ? "accent" : "neutral"}>{ds.source === "manifest" ? "Manifest" : ds.source === "mcp" ? "MCP (backend)" : "Not connected"}</Badge>
        </div>
        <p className="truncate text-[11px] text-ink-3">
          {ds.source === "manifest" ? ds.manifestUrl : ds.source === "mcp" ? "MCP server configured on the backend (DS_MCP_URL)" : "Connect a design system to begin."}
        </p>
        <Button size="sm" onClick={onOpenSettings}>
          {configured ? "Change source" : "Connect a design system"}
        </Button>
      </Card>

      {configured && (
        <Card className="space-y-2 p-3">
          <p className="text-[13px] font-medium">{existing ? "Refine the reconstruction" : "Rebuild this page"}</p>
          <textarea
            aria-label="Instructions for the reconstruction"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={2}
            placeholder={existing ? "e.g. use the secondary button variant in the header" : "Optional: anything to emphasise or avoid"}
            className="w-full resize-none rounded-lg border border-line bg-surface px-2.5 py-2 text-xs focus:border-ink-3 focus:outline-none"
          />
          <Button variant="primary" size="sm" className="w-full" disabled={busy} onClick={() => onRebuild(prompt.trim(), existing?.id)}>
            {existing ? "Refine reconstruction" : "Rebuild with design system"}
          </Button>
        </Card>
      )}

      {existing && payload && (
        <Card className="space-y-2 p-3">
          <p className="text-[13px] font-medium">Current reconstruction · {payload.name}</p>
          <ul className="space-y-1 text-[11px] text-ink-2">
            {existing.classMappings.slice(0, 8).map((m) => (
              <li key={m.selector} className="truncate">
                <code>{m.selector}</code> → <strong>{m.component}</strong>
                {m.variant ? ` (${m.variant})` : ""} · {(m.confidence * 100).toFixed(0)}%
              </li>
            ))}
          </ul>
          {payload.unmapped.length > 0 && <p className="text-[11px] text-ink-3">{payload.unmapped.length} element group(s) kept their original design.</p>}
          {Object.keys(payload.themes).length > 1 && (
            <label className="flex items-center justify-between text-xs">
              <span className="text-ink-2">Theme</span>
              <select value={payload.activeTheme ?? ""} onChange={(e) => onTheme(existing, e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-xs">
                {Object.keys(payload.themes).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </Card>
      )}

      <p className="text-[11px] leading-4 text-ink-3">
        Only components and classes that exist in your design system are applied; anything StyleLayer can't map with confidence stays as it was. Reset or undo restores the original page.
      </p>
    </PanelShell>
  );
}
