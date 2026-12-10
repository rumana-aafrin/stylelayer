import { useState } from "react";
import type { Scope, SiteProfile, Transformation } from "../types";
import { EditTransformation } from "./EditTransformation";
import { TransformationCard } from "./TransformationCard";
import { Section } from "./ui/Section";

interface Props {
  domain: string;
  path: string;
  site: SiteProfile | null;
  global: SiteProfile | null;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string, patch: { title: string; css: string; scope: Scope }) => void;
  onReapply: (t: Transformation) => void;
}

export function SavedPreferences({ domain, path, site, global, onToggle, onDelete, onEdit, onReapply }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const all = site?.transformations ?? [];
  const groups = [
    { title: `This page (${path})`, items: all.filter((t) => t.scope.kind === "page") },
    { title: `This site (${domain})`, items: all.filter((t) => t.scope.kind === "domain") },
    { title: "All sites", items: global?.transformations ?? [] },
  ];
  const empty = groups.every((g) => g.items.length === 0);

  if (empty) {
    return <p className="rounded-xl border border-dashed border-line p-6 text-center text-xs text-ink-3">No saved preferences for {domain} yet.</p>;
  }

  return (
    <div className="space-y-5">
      {groups.map((g) =>
        g.items.length === 0 ? null : (
          <Section key={g.title} title={g.title}>
            <div className="space-y-2">
              {[...g.items].reverse().map((t) =>
                editing === t.id ? (
                  <EditTransformation
                    key={t.id}
                    t={t}
                    path={path}
                    onCancel={() => setEditing(null)}
                    onSave={(patch) => {
                      onEdit(t.id, patch);
                      setEditing(null);
                    }}
                  />
                ) : (
                  <TransformationCard
                    key={t.id}
                    t={t}
                    onToggle={() => onToggle(t.id)}
                    onDelete={() => onDelete(t.id)}
                    onEdit={() => setEditing(t.id)}
                    onReapply={t.source === "ai" ? () => onReapply(t) : undefined}
                  />
                ),
              )}
            </div>
          </Section>
        ),
      )}
    </div>
  );
}
