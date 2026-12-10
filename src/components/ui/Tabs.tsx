export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-line px-3">
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(item.id)}
            className={`-mb-px border-b-2 px-2 py-2 text-[13px] font-medium transition-colors ${selected ? "border-ink text-ink" : "border-transparent text-ink-3 hover:text-ink-2"}`}
          >
            {item.label}
            {item.count ? <span className="ml-1 text-ink-3">{item.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
