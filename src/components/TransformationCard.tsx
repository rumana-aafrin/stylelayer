import { useState } from "react";
import type { Transformation } from "../types";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { Toggle } from "./ui/Toggle";

const SOURCE_LABEL: Record<Transformation["source"], string> = {
  ai: "AI",
  preset: "Preset",
  manual: "Manual",
  focus: "Focus",
  accessibility: "Access",
  "design-system": "Design system",
};

interface Props {
  t: Transformation;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onReapply?: () => void;
}

export function TransformationCard({ t, onToggle, onEdit, onDelete, onReapply }: Props) {
  const [open, setOpen] = useState(false);
  const d = t.details;
  return (
    <Card className={`p-3 ${t.enabled ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Badge tone={t.source === "ai" || t.source === "design-system" ? "accent" : "neutral"}>{SOURCE_LABEL[t.source]}</Badge>
            <p className="truncate text-[13px] font-medium" title={t.title}>
              {t.title}
            </p>
          </div>
          <p className="mt-1 text-xs leading-5 text-ink-2">{t.summary}</p>
        </div>
        <Toggle checked={t.enabled} onChange={onToggle} label={`${t.enabled ? "Disable" : "Enable"} ${t.title}`} />
      </div>

      {open && (
        <div className="mt-2 space-y-1.5 border-t border-line pt-2 text-[11px] text-ink-2">
          {t.prompt && t.source === "ai" && <p>“{t.prompt}”</p>}
          {t.operations.length > 0 && <p>Element operations: {t.operations.map((o) => `${o.op} ${o.selector}`).join("; ").slice(0, 300)}</p>}
          {d &&
            (["typography", "colors", "spacing", "layout", "accessibility", "risks", "unsupported"] as const).map((k) =>
              d[k].length ? (
                <p key={k}>
                  <span className="font-medium capitalize">{k}:</span> {d[k].join("; ")}
                </p>
              ) : null,
            )}
          {d && d.tokens.length > 0 && <p>Tokens: {d.tokens.map((tk) => `${tk.name}=${tk.value}`).join(", ").slice(0, 300)}</p>}
          <p className="text-ink-3">Updated {new Date(t.updatedAt).toLocaleString()}</p>
        </div>
      )}

      <div className="mt-2 flex flex-wrap gap-1">
        <Button size="sm" variant="ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "Less" : "Details"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onEdit}>
          Edit
        </Button>
        {onReapply && (
          <Button size="sm" variant="ghost" onClick={onReapply} title="Run the same prompt again against the page as it is now">
            Reapply
          </Button>
        )}
        <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft hover:text-danger" onClick={onDelete}>
          Delete
        </Button>
      </div>
    </Card>
  );
}
