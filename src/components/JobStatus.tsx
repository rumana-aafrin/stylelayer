import type { JobState } from "../hooks/useJob";
import { Spinner } from "./ui/Spinner";

const STEPS = [
  { id: "submitted", label: "Prompt submitted" },
  { id: "analysing", label: "Analysing website" },
  { id: "generating", label: "Generating transformation" },
  { id: "applying", label: "Applying changes" },
] as const;

const FINAL = {
  success: { title: "Transformation successful", cls: "border-ok/25 bg-ok-soft text-ok" },
  failed: { title: "Transformation failed", cls: "border-danger/25 bg-danger-soft text-danger" },
  "no-changes": { title: "No changes detected", cls: "border-warn/25 bg-warn-soft text-warn" },
  unsupported: { title: "Unsupported website", cls: "border-line bg-subtle text-ink-2" },
} as const;

export function JobStatus({ state, onDismiss }: { state: JobState; onDismiss: () => void }) {
  if (state.stage === "idle") return null;

  if (state.stage in FINAL) {
    const f = FINAL[state.stage as keyof typeof FINAL];
    const r = state.outcome?.report;
    return (
      <div role={state.stage === "failed" ? "alert" : "status"} className={`rounded-xl border p-3 text-sm ${f.cls}`}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{f.title}</p>
            <p className="mt-0.5 text-[13px] leading-5 text-ink-2">{state.message}</p>
            {r && state.stage === "success" && (
              <p className="mt-1 text-[11px] text-ink-3">
                {r.activeTransformations} active layer(s) · {r.matchedOperations} element(s) targeted
                {r.appliedClassMappings ? ` · ${r.appliedClassMappings} component(s) applied` : ""}
                {r.usingFallbackSheet ? " · CSP fallback in use" : ""}
              </p>
            )}
            {state.warnings.length > 0 && (
              <details className="mt-2 text-[12px] text-ink-2">
                <summary className="cursor-pointer">{state.warnings.length} note(s)</summary>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {state.warnings.slice(0, 10).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
          <button type="button" onClick={onDismiss} aria-label="Dismiss" className="text-ink-3 hover:text-ink">
            ✕
          </button>
        </div>
      </div>
    );
  }

  const currentIndex = STEPS.findIndex((s) => s.id === state.stage);
  return (
    <div role="status" aria-live="polite" className="rounded-xl border border-line bg-surface p-3">
      <ol className="space-y-1.5">
        {STEPS.map((step, i) => {
          const done = i < currentIndex;
          const now = i === currentIndex;
          return (
            <li key={step.id} className={`flex items-center gap-2 text-[13px] ${now ? "font-medium text-ink" : done ? "text-ink-2" : "text-ink-3"}`}>
              <span className="flex h-4 w-4 items-center justify-center">
                {now ? <Spinner /> : done ? <span className="text-ok">✓</span> : <span className="h-1.5 w-1.5 rounded-full bg-line-strong" />}
              </span>
              {step.label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
