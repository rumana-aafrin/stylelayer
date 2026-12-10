import { useEffect, useState } from "react";
import { Button } from "./ui/Button";

/** Undo last change · temporarily disable · reset website. */
export function ControlBar({
  canUndo,
  paused,
  hasAny,
  onUndo,
  onPause,
  onReset,
}: {
  canUndo: boolean;
  paused: boolean;
  hasAny: boolean;
  onUndo: () => void;
  onPause: (paused: boolean) => void;
  onReset: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), 4000);
    return () => clearTimeout(t);
  }, [confirm]);

  return (
    <div className="sticky bottom-0 flex gap-1.5 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur">
      <Button size="sm" disabled={!canUndo} onClick={onUndo}>
        ↶ Undo
      </Button>
      <Button size="sm" disabled={!hasAny && !paused} onClick={() => onPause(!paused)} aria-pressed={paused}>
        {paused ? "Resume" : "Disable temporarily"}
      </Button>
      <Button
        size="sm"
        variant="danger"
        className="ml-auto"
        disabled={!hasAny && !paused}
        onClick={() => {
          if (confirm) {
            setConfirm(false);
            onReset();
          } else setConfirm(true);
        }}
      >
        {confirm ? "Confirm reset" : "Reset website"}
      </Button>
    </div>
  );
}
