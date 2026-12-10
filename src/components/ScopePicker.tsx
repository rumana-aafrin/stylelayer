import type { Scope } from "../types";

export type ScopeChoice = "domain" | "page" | "global";

export function toScope(choice: ScopeChoice, path: string): Scope {
  return choice === "page" ? { kind: "page", path } : choice === "global" ? { kind: "global" } : { kind: "domain" };
}

const OPTIONS: { id: ScopeChoice; label: string }[] = [
  { id: "domain", label: "This site" },
  { id: "page", label: "This page" },
  { id: "global", label: "All sites" },
];

export function ScopePicker({ value, onChange }: { value: ScopeChoice; onChange: (v: ScopeChoice) => void }) {
  return (
    <div role="radiogroup" aria-label="Apply changes to" className="inline-flex rounded-lg border border-line bg-subtle p-0.5">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-md px-2 py-1 text-xs font-medium ${value === o.id ? "bg-surface text-ink shadow-sm" : "text-ink-3 hover:text-ink-2"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
