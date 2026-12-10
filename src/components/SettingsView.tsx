import { useEffect, useState } from "react";
import { sendToBackground, type UsageSummary } from "../lib/messages";
import { errorMessage } from "../lib/errors";
import type { Settings } from "../types";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { Field, TextInput } from "./ui/Field";
import { Section } from "./ui/Section";
import { Toggle } from "./ui/Toggle";

interface Props {
  settings: Settings;
  update: (patch: Partial<Settings>) => Promise<Settings>;
  backend: { state: "checking" | "online" | "offline"; info: { model: string; provider: string; designSystemMcp: { configured: boolean; name: string | null } } | null; error: string | null; check: () => void };
  onClearAll: () => Promise<void>;
}

export function SettingsView({ settings, update, backend, onClearAll }: Props) {
  const [draft, setDraft] = useState({ backendUrl: settings.backendUrl, backendToken: settings.backendToken });
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [sites, setSites] = useState<string[]>([]);
  const [dsTest, setDsTest] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const ds = settings.designSystem;

  const loadSites = async () => setSites(((await chrome.permissions.getAll()).origins ?? []).filter((o) => !o.startsWith("*://*.")));
  useEffect(() => {
    void loadSites();
    void sendToBackground({ type: "bg/usage" }).then((r) => r.ok && setUsage(r.data)).catch(() => undefined);
  }, [backend.state]);

  const saveBackend = async () => {
    await update({ backendUrl: draft.backendUrl.trim() || "http://localhost:8787", backendToken: draft.backendToken.trim() });
    backend.check();
  };

  const testDs = async () => {
    setDsTest("Testing… (asks Claude to list components through the MCP server)");
    const r = await sendToBackground({ type: "bg/testDesignSystem" }).catch((e) => ({ ok: false as const, error: errorMessage(e) }));
    setDsTest(r.ok ? `Connected via ${r.data.source}. Found ${r.data.components.length} component(s): ${r.data.components.slice(0, 12).join(", ")}` : `Failed: ${r.error}`);
  };

  return (
    <div className="space-y-6 p-4">
      <Section title="General">
        <Card className="flex items-center justify-between p-3">
          <div>
            <p className="text-[13px] font-medium">StyleLayer on all sites</p>
            <p className="text-[11px] text-ink-3">Turn off to see every site's original design. Nothing is deleted.</p>
          </div>
          <Toggle checked={settings.enabledEverywhere} onChange={(v) => void update({ enabledEverywhere: v })} label="Enable StyleLayer on all sites" />
        </Card>
      </Section>

      <Section
        title="AI backend"
        action={
          <Badge tone={backend.state === "online" ? "ok" : backend.state === "offline" ? "danger" : "neutral"} dot>
            {backend.state === "online" ? `Online · ${backend.info?.model}` : backend.state === "offline" ? "Offline" : "Checking"}
          </Badge>
        }
      >
        <Card className="space-y-3 p-3">
          <p className="text-[11px] leading-4 text-ink-3">
            AI requests go to a backend you run (<code>npm run server</code>). It holds your Anthropic credentials, so no API key is ever stored in the extension.
          </p>
          <Field label="Backend URL">
            <TextInput value={draft.backendUrl} onChange={(e) => setDraft({ ...draft, backendUrl: e.target.value })} />
          </Field>
          <Field label="Backend token (optional)" hint="Must match BACKEND_TOKEN in the backend's .env. This is not an Anthropic key.">
            <TextInput type="password" value={draft.backendToken} onChange={(e) => setDraft({ ...draft, backendToken: e.target.value })} />
          </Field>
          <div className="flex gap-2">
            <Button size="sm" variant="primary" onClick={() => void saveBackend()}>
              Save & test
            </Button>
          </div>
          {backend.state === "offline" && backend.error && <p className="text-[11px] text-danger">{backend.error}</p>}
          {usage && (
            <p className="text-[11px] text-ink-3">
              Today: {usage.requests}/{usage.limitPerDay} requests · {usage.inputTokens.toLocaleString()} input / {usage.outputTokens.toLocaleString()} output tokens
            </p>
          )}
        </Card>
      </Section>

      <Section title="Privacy">
        <Card className="space-y-3 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium">Send page summaries to AI</p>
              <p className="text-[11px] leading-4 text-ink-3">Needed for AI changes only. Presets, Focus mode and Accessibility tools work locally.</p>
            </div>
            <Toggle
              checked={settings.aiConsent}
              onChange={(v) => void update({ aiConsent: v, consentedAt: v ? Date.now() : null })}
              label="Allow sending page summaries to AI"
            />
          </div>
          <ul className="list-disc space-y-1 pl-4 text-[11px] leading-4 text-ink-2">
            <li>Preferences, history and settings are stored only in this browser (chrome.storage.local).</li>
            <li>StyleLayer runs only on sites you enabled. It never reads form values, passwords, payment details, cookies or tokens.</li>
            <li>AI requests carry a structural summary of the page, not its full content. Text samples are short, with emails and long numbers removed.</li>
            <li>AI output is validated against a strict schema and sanitised. It can only add CSS and allowlisted, reversible operations; it can never run code.</li>
          </ul>
        </Card>
        <Card className="space-y-2 p-3">
          <p className="text-[13px] font-medium">Sites with access</p>
          {sites.length === 0 ? (
            <p className="text-[11px] text-ink-3">None yet.</p>
          ) : (
            <ul className="space-y-1">
              {sites.map((o) => (
                <li key={o} className="flex items-center justify-between gap-2 text-xs">
                  <code className="truncate">{o}</code>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      const host = o.replace(/^\*:\/\//, "").replace(/\/\*$/, "");
                      await chrome.permissions.remove({ origins: [o, `*://*.${host}/*`] }).catch(() => false);
                      await loadSites();
                    }}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Section>

      <Section title="Design system (experimental)">
        <Card className="space-y-3 p-3">
          <div role="radiogroup" aria-label="Design system source" className="space-y-1.5 text-xs">
            {(
              [
                ["none", "Not connected"],
                ["manifest", "Manifest URL (JSON tokens + components)"],
                ["mcp", "MCP server (configured on the backend)"],
              ] as const
            ).map(([id, label]) => (
              <label key={id} className="flex items-center gap-2">
                <input type="radio" name="ds-source" className="accent-ink" checked={ds.source === id} onChange={() => void update({ designSystem: { ...ds, source: id } })} />
                {label}
              </label>
            ))}
          </div>
          {ds.source === "manifest" && (
            <Field label="Manifest URL" hint="See docs/design-system-manifest.md for the format.">
              <TextInput defaultValue={ds.manifestUrl} placeholder="https://…/stylelayer-manifest.json" onBlur={(e) => void update({ designSystem: { ...ds, manifestUrl: e.target.value.trim() } })} />
            </Field>
          )}
          {ds.source === "mcp" && (
            <>
              <p className="text-[11px] leading-4 text-ink-3">
                Set <code>DS_MCP_URL</code> (and <code>DS_MCP_TOKEN</code> if needed) in the backend's .env. Claude reads components through the server; StyleLayer only keeps components it can verify in those tool results.{" "}
                {backend.info ? (backend.info.designSystemMcp.configured ? `Backend reports: ${backend.info.designSystemMcp.name}.` : "Backend reports: not configured.") : ""}
              </p>
              <Field label="Component stylesheet URLs (one per line)" hint="CSS that renders the components, e.g. your design system's published stylesheet.">
                <textarea
                  defaultValue={ds.stylesheetUrls.join("\n")}
                  rows={3}
                  onBlur={(e) =>
                    void update({
                      designSystem: {
                        ...ds,
                        stylesheetUrls: e.target.value
                          .split("\n")
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .slice(0, 10),
                      },
                    })
                  }
                  className="w-full rounded-lg border border-line bg-surface p-2 font-mono text-[11px] focus:border-ink-3 focus:outline-none"
                />
              </Field>
              <Button size="sm" onClick={() => void testDs()}>
                Test MCP connection
              </Button>
              {dsTest && <p className="text-[11px] leading-4 text-ink-2">{dsTest}</p>}
            </>
          )}
        </Card>
      </Section>

      <Section title="Data">
        <Button
          variant="danger"
          size="sm"
          onClick={async () => {
            if (!confirmClear) return setConfirmClear(true);
            await onClearAll();
            setConfirmClear(false);
          }}
        >
          {confirmClear ? "Click again: delete all preferences and history on every site" : "Delete all saved data"}
        </Button>
      </Section>
    </div>
  );
}
