import { Badge } from "./ui/Badge";
import { Logo } from "./ui/Logo";

export type ExtensionStatus = "active" | "idle" | "paused" | "off" | "no-access" | "unsupported";

const STATUS: Record<ExtensionStatus, { label: string; tone: "ok" | "neutral" | "warn" | "danger" }> = {
  active: { label: "Active", tone: "ok" },
  idle: { label: "Ready", tone: "neutral" },
  paused: { label: "Paused", tone: "warn" },
  off: { label: "Off everywhere", tone: "warn" },
  "no-access": { label: "No access", tone: "neutral" },
  unsupported: { label: "Unavailable", tone: "neutral" },
};

export function Header({ domain, status, onSettings, settingsOpen }: { domain: string | null; status: ExtensionStatus; onSettings: () => void; settingsOpen: boolean }) {
  const s = STATUS[status];
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2.5 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur">
      <Logo />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-semibold tracking-tight">StyleLayer</h1>
          <Badge tone={s.tone} dot>
            {s.label}
          </Badge>
        </div>
        <p className="truncate text-xs text-ink-3" title={domain ?? undefined}>
          {domain ?? "No website"}
        </p>
      </div>
      <button
        type="button"
        onClick={onSettings}
        aria-label={settingsOpen ? "Close settings" : "Settings"}
        aria-pressed={settingsOpen}
        className={`flex h-8 w-8 items-center justify-center rounded-lg text-ink-2 hover:bg-subtle ${settingsOpen ? "bg-subtle text-ink" : ""}`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </svg>
      </button>
    </header>
  );
}
