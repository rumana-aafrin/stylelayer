import { useCallback, useEffect, useMemo, useState } from "react";
import { ACCESSIBILITY_PRESETS, cvdPreset } from "../accessibility/presets";
import { AccessGate } from "../components/AccessGate";
import { Composer } from "../components/Composer";
import { ConsentDialog } from "../components/ConsentDialog";
import { ControlBar } from "../components/ControlBar";
import { Header, type ExtensionStatus } from "../components/Header";
import { HistoryView } from "../components/HistoryView";
import { JobStatus } from "../components/JobStatus";
import { AccessibilityPanel } from "../components/panels/AccessibilityPanel";
import { CustomThemePanel } from "../components/panels/CustomThemePanel";
import { DesignSystemPanel } from "../components/panels/DesignSystemPanel";
import { FocusPanel } from "../components/panels/FocusPanel";
import { QuickActions, type QuickAction } from "../components/QuickActions";
import { SavedPreferences } from "../components/SavedPreferences";
import { toScope, type ScopeChoice } from "../components/ScopePicker";
import { SettingsView } from "../components/SettingsView";
import { Section } from "../components/ui/Section";
import { Tabs } from "../components/ui/Tabs";
import { useActiveTab } from "../hooks/useActiveTab";
import { useBackendStatus } from "../hooks/useBackendStatus";
import { useJob } from "../hooks/useJob";
import { useProfiles } from "../hooks/useProfiles";
import { useSettings } from "../hooks/useSettings";
import { useSiteAccess } from "../hooks/useSiteAccess";
import { errorMessage } from "../lib/errors";
import type { Broadcast } from "../lib/messages";
import { applyPreset } from "../services/presets";
import { callTab } from "../services/tabBridge";
import * as store from "../storage/profiles";
import { clearHistory } from "../storage/history";
import { PRESETS, buildCustomTheme } from "../transformations/presets";
import type { CvdType, DistractionCandidate, Transformation, TransformMode } from "../types";

type View = "create" | "saved" | "history";
type Panel = null | "accessibility" | "focus" | "custom-theme" | "design-system";

export default function App() {
  const tab = useActiveTab();
  const access = useSiteAccess(tab);
  const { settings, update } = useSettings();
  const backend = useBackendStatus(settings.backendUrl);
  const { site, global, history, active, canUndo, canRedo } = useProfiles(tab.domain, tab.path, settings.enabledEverywhere);
  const job = useJob();

  const [view, setView] = useState<View>("create");
  const [panel, setPanel] = useState<Panel>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [scope, setScope] = useState<ScopeChoice>("domain");
  const [pendingPrompt, setPendingPrompt] = useState<{ prompt: string; mode: TransformMode } | null>(null);

  const domain = tab.domain;
  const paused = site?.paused ?? false;
  const activePresets = useMemo(() => new Set(active.map((t) => t.presetId).filter((x): x is string => !!x)), [active]);
  const dsTransformation = useMemo(() => [...(site?.transformations ?? [])].reverse().find((t) => t.source === "design-system") ?? null, [site]);
  const savedCount = (site?.transformations.length ?? 0) + (global?.transformations.length ?? 0);

  // Reset transient UI when the user switches site.
  useEffect(() => {
    setPanel(null);
    job.reset();
    setPendingPrompt(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain]);

  // The picker can be closed from the page (Esc / Done).
  useEffect(() => {
    const onMsg = (m: Broadcast) => m?.type === "broadcast/pickerClosed" && job.report("idle", "");
    chrome.runtime.onMessage.addListener(onMsg);
    return () => chrome.runtime.onMessage.removeListener(onMsg);
  }, [job]);

  const status: ExtensionStatus = !tab.isWebPage
    ? "unsupported"
    : !access.granted
      ? "no-access"
      : !settings.enabledEverywhere
        ? "off"
        : paused
          ? "paused"
          : active.length > 0
            ? "active"
            : "idle";

  const runAi = useCallback(
    async (prompt: string, mode: TransformMode = "custom", replaceId?: string, scopeOverride?: Transformation["scope"]) => {
      if (tab.tabId === null) return false;
      if (!settings.aiConsent) {
        setPendingPrompt({ prompt, mode });
        return false;
      }
      const outcome = await job.transform({ tabId: tab.tabId, prompt, mode, scope: scopeOverride ?? toScope(scope, tab.path), replaceId });
      return outcome.stage === "success";
    },
    [tab.tabId, tab.path, settings.aiConsent, scope, job],
  );

  const guard = async (label: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      if (tab.tabId !== null) {
        const report = await callTab(tab.tabId, { type: "content/report" });
        const blocked = report.blockedOperations.length ? ` ${report.blockedOperations.length} operation(s) were blocked to protect essential content.` : "";
        job.report("success", `${label}.${blocked}`);
      }
    } catch (err) {
      job.report("failed", errorMessage(err));
    }
  };

  const addPreset = (presetId: string, source: Transformation["source"] = "preset") => {
    const preset = PRESETS[presetId] ?? ACCESSIBILITY_PRESETS[presetId];
    if (!preset || !domain) return;
    void guard(`${preset.name} applied`, () => applyPreset(domain, preset, toScope(scope, tab.path), source));
  };

  const onQuickAction = (a: QuickAction) => {
    if (a === "minimalist") return addPreset("scandinavian");
    if (a === "dark" || a === "geocities" || a === "large-type") return addPreset(a);
    setPanel(a);
  };

  const startPicker = async () => {
    if (tab.tabId === null) return;
    try {
      await callTab(tab.tabId, { type: "content/startPicker" });
      job.report("idle", "");
    } catch (err) {
      job.report("failed", errorMessage(err));
    }
  };

  const hideDistractions = async (items: DistractionCandidate[]) => {
    if (!domain || tab.tabId === null) return;
    await callTab(tab.tabId, { type: "content/clearPreview" }).catch(() => undefined);
    await guard(`Hid ${items.length} distraction(s)`, () =>
      store.addTransformation(domain, {
        source: "focus",
        mode: "focus",
        title: `Focus: hide ${items.length} element(s)`,
        prompt: "Focus mode",
        summary: items.map((i) => i.label).join(", ").slice(0, 300),
        scope: toScope(scope, tab.path),
        css: "",
        variables: [],
        htmlFilters: [],
        operations: items.map((i) => ({ op: "hide" as const, selector: i.selector, reason: i.reason })),
        classMappings: [],
        features: [],
      }),
    );
  };

  // ---------- render ----------
  const gate = !tab.isWebPage ? (tab.urlHidden ? "hidden" : "unsupported") : access.granted === false ? "request" : null;

  return (
    <div className="flex min-h-screen flex-col">
      <Header domain={domain} status={status} settingsOpen={showSettings} onSettings={() => setShowSettings(!showSettings)} />

      {showSettings ? (
        <SettingsView
          settings={settings}
          update={update}
          backend={backend}
          onClearAll={async () => {
            const profiles = await store.listProfiles();
            for (const p of profiles) {
              await chrome.storage.local.remove(`site:${p.key}`);
              await clearHistory(p.key);
            }
          }}
        />
      ) : gate ? (
        <AccessGate kind={gate} domain={domain} onRequest={() => void access.request()} />
      ) : access.granted === null || !domain ? null : (
        <>
          <Tabs<View>
            value={view}
            onChange={setView}
            items={[
              { id: "create", label: "Create" },
              { id: "saved", label: "Saved", count: savedCount },
              { id: "history", label: "History", count: history.length },
            ]}
          />
          <main className="flex-1 space-y-5 p-4">
            {!settings.enabledEverywhere && (
              <p className="rounded-lg border border-warn/25 bg-warn-soft px-3 py-2 text-xs text-warn">StyleLayer is turned off on all sites (Settings → General).</p>
            )}
            {paused && <p className="rounded-lg border border-warn/25 bg-warn-soft px-3 py-2 text-xs text-warn">Disabled on {domain}. You're seeing the original design.</p>}

            {pendingPrompt && (
              <ConsentDialog
                backendUrl={settings.backendUrl}
                loadPreview={() => callTab(tab.tabId!, { type: "content/getPageContext" })}
                onCancel={() => setPendingPrompt(null)}
                onAllow={async () => {
                  await update({ aiConsent: true, consentedAt: Date.now() });
                  const p = pendingPrompt;
                  setPendingPrompt(null);
                  if (tab.tabId !== null) await job.transform({ tabId: tab.tabId, prompt: p.prompt, mode: p.mode, scope: toScope(scope, tab.path) });
                }}
              />
            )}

            {view === "create" && (
              <>
                {panel === null && (
                  <>
                    <Composer
                      busy={job.busy}
                      scope={scope}
                      onScope={setScope}
                      onSubmit={(p) => runAi(p)}
                      aiAvailable={backend.state !== "offline"}
                      onSetUpAi={() => setShowSettings(true)}
                    />
                    <JobStatus state={job.state} onDismiss={job.reset} />
                    <Section title="Quick actions">
                      <QuickActions onAction={onQuickAction} disabled={job.busy} activePresets={activePresets} />
                    </Section>
                    <button type="button" onClick={() => void startPicker()} className="w-full rounded-xl border border-dashed border-line-strong p-2.5 text-xs font-medium text-ink-2 hover:bg-subtle">
                      ⌖ Select elements on the page
                    </button>
                  </>
                )}
                {panel !== null && <JobStatus state={job.state} onDismiss={job.reset} />}
                {panel === "accessibility" && (
                  <AccessibilityPanel
                    active={active}
                    busy={job.busy}
                    onBack={() => setPanel(null)}
                    onPreset={(id) => addPreset(id, "accessibility")}
                    onCvd={(type: CvdType) => domain && void guard("Colour adjustment applied", () => applyPreset(domain, cvdPreset(type), toScope(scope, tab.path), "accessibility"))}
                    onDescribe={(p) => void runAi(p, "accessibility")}
                  />
                )}
                {panel === "focus" && tab.tabId !== null && (
                  <FocusPanel
                    active={active}
                    onBack={() => {
                      void callTab(tab.tabId!, { type: "content/clearPreview" }).catch(() => undefined);
                      setPanel(null);
                    }}
                    detect={() => callTab(tab.tabId!, { type: "content/detectDistractions" })}
                    preview={(selectors) => void callTab(tab.tabId!, { type: "content/previewOperations", operations: selectors.map((s) => ({ op: "dim", selector: s })) }).catch(() => undefined)}
                    clearPreview={() => void callTab(tab.tabId!, { type: "content/clearPreview" }).catch(() => undefined)}
                    onHide={hideDistractions}
                    onPreset={(id) => addPreset(id, "focus")}
                    onPick={() => void startPicker()}
                  />
                )}
                {panel === "custom-theme" && (
                  <CustomThemePanel
                    onBack={() => setPanel(null)}
                    onApply={(theme) => domain && void guard("Custom theme applied", () => applyPreset(domain, buildCustomTheme(theme), toScope(scope, tab.path)))}
                  />
                )}
                {panel === "design-system" && (
                  <DesignSystemPanel
                    settings={settings}
                    existing={dsTransformation}
                    busy={job.busy}
                    onBack={() => setPanel(null)}
                    onOpenSettings={() => setShowSettings(true)}
                    onRebuild={(prompt, replaceId) => {
                      if (tab.tabId === null) return;
                      if (!settings.aiConsent) return setPendingPrompt({ prompt: prompt || "Rebuild with design system", mode: "design-system" });
                      void job.reconstruct({ tabId: tab.tabId, prompt, scope: toScope(scope, tab.path), replaceId });
                    }}
                    onTheme={(t, theme) =>
                      domain && t.designSystem && void store.replaceTransformation(domain, t.id, { designSystem: { ...t.designSystem, activeTheme: theme } })
                    }
                  />
                )}
              </>
            )}

            {view === "saved" && (
              <SavedPreferences
                domain={domain}
                path={tab.path}
                site={site}
                global={global}
                onToggle={(id) => void store.toggleTransformation(domain, id)}
                onDelete={(id) => void store.deleteTransformation(domain, id)}
                onEdit={(id, patch) => void store.replaceTransformation(domain, id, patch, "edit")}
                onReapply={(t) => {
                  setView("create");
                  void runAi(t.prompt, t.mode, t.id, t.scope);
                }}
              />
            )}

            {view === "history" && (
              <HistoryView entries={history} canUndo={canUndo} canRedo={canRedo} onUndo={() => void store.undo(domain)} onRedo={() => void store.redo(domain)} />
            )}
          </main>
          <ControlBar
            canUndo={canUndo}
            paused={paused}
            hasAny={(site?.transformations.length ?? 0) > 0}
            onUndo={() => void store.undo(domain).then((t) => t && job.report("success", `Undid “${t.title}”. Redo is in History.`))}
            onPause={(p) => void store.setPaused(domain, p)}
            onReset={() => void store.resetSite(domain).then(() => job.report("success", `Reset ${domain} to its original design.`))}
          />
        </>
      )}
    </div>
  );
}
