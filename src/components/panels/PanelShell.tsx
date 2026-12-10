import type { ReactNode } from "react";

export function PanelShell({ title, description, onBack, children }: { title: string; description: string; onBack: () => void; children: ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2">
        <button type="button" onClick={onBack} aria-label="Back" className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg text-ink-2 hover:bg-subtle">
          ←
        </button>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
          <p className="mt-0.5 text-xs leading-5 text-ink-3">{description}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
