import { useState } from "react";
import { sanitizeCss } from "../lib/sanitizeCss";
import type { Scope, Transformation } from "../types";
import { ScopePicker, toScope, type ScopeChoice } from "./ScopePicker";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { Field, TextInput } from "./ui/Field";

const choiceOf = (s: Scope): ScopeChoice => (s.kind === "page" ? "page" : s.kind === "global" ? "global" : "domain");

export function EditTransformation({
  t,
  path,
  onSave,
  onCancel,
}: {
  t: Transformation;
  path: string;
  onSave: (patch: { title: string; css: string; scope: Scope }) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(t.title);
  const [css, setCss] = useState(t.css);
  const [scope, setScope] = useState<ScopeChoice>(choiceOf(t.scope));
  const cleaned = sanitizeCss(css);
  const changedBySanitizer = cleaned !== css;

  return (
    <Card className="space-y-3 p-3">
      <p className="text-[13px] font-semibold">Edit preference</p>
      <Field label="Name">
        <TextInput value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="space-y-1">
        <span className="text-xs font-medium text-ink-2">Applies to</span>
        <div>
          <ScopePicker value={scope} onChange={setScope} />
        </div>
        {scope === "page" && <p className="text-[11px] text-ink-3">Page: {t.scope.kind === "page" ? t.scope.path : path}</p>}
      </div>
      <Field label="CSS" hint={changedBySanitizer ? "Unsafe parts (imports, remote URLs, script) will be removed when you save." : "Validated and sanitised before it's applied."}>
        <textarea
          value={css}
          onChange={(e) => setCss(e.target.value)}
          rows={8}
          spellCheck={false}
          className="w-full rounded-lg border border-line bg-canvas p-2 font-mono text-[11px] leading-4 focus:border-ink-3 focus:outline-none"
        />
      </Field>
      <div className="flex gap-2">
        <Button
          variant="primary"
          size="sm"
          onClick={() =>
            onSave({
              title: title.trim() || t.title,
              css: cleaned,
              scope: scope === "page" ? { kind: "page", path: t.scope.kind === "page" ? t.scope.path : path } : toScope(scope, path),
            })
          }
        >
          Save
        </Button>
        <Button size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </Card>
  );
}
