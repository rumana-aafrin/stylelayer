import type { ReactNode } from "react";

export function Section({ title, action, children, id }: { title: string; action?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="space-y-2" aria-labelledby={id}>
      <div className="flex items-center justify-between">
        <h2 id={id} className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
