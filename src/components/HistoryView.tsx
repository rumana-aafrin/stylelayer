import type { HistoryEntry } from "../types";
import { Button } from "./ui/Button";

const ACTION_LABEL: Record<HistoryEntry["action"], string> = {
  add: "Applied",
  undo: "Undid",
  redo: "Redid",
  toggle: "Toggled",
  edit: "Edited",
  delete: "Deleted",
  reset: "Reset",
  reapply: "Reapplied",
  pause: "Paused",
  resume: "Resumed",
};

export function HistoryView({ entries, canUndo, canRedo, onUndo, onRedo }: { entries: HistoryEntry[]; canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void }) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Button size="sm" disabled={!canUndo} onClick={onUndo}>
          ↶ Undo
        </Button>
        <Button size="sm" disabled={!canRedo} onClick={onRedo}>
          ↷ Redo
        </Button>
        <span className="ml-auto self-center text-[11px] text-ink-3">Last {entries.length} of max 100</span>
      </div>
      {entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-xs text-ink-3">No history on this site yet.</p>
      ) : (
        <ol className="relative space-y-3 border-l border-line pl-4">
          {[...entries].reverse().map((e) => (
            <li key={e.id} className="relative">
              <span aria-hidden className="absolute top-1.5 -left-[21px] h-2 w-2 rounded-full border border-line-strong bg-surface" />
              <p className="text-xs">
                <span className="font-medium">{ACTION_LABEL[e.action]}</span> <span className="text-ink-2">{e.title}</span>
              </p>
              {e.summary && <p className="text-[11px] leading-4 text-ink-3">{e.summary}</p>}
              <p className="text-[10px] text-ink-3">
                {new Date(e.timestamp).toLocaleString()} · {e.prevState.length} → {e.nextState.length} active
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
