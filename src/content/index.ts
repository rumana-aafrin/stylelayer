/**
 * Content script entry. Registered (by the background worker) only for sites the
 * user granted access to, at document_start, so saved styles land before first
 * paint and the original design doesn't flash.
 *
 * It renders whatever storage says for this domain + path and re-renders when
 * storage changes (from the side panel, another tab, or undo/redo), on SPA route
 * changes, and on back/forward-cache restores.
 */
import type { ContentRequest } from "../lib/messages";
import { domainFromUrl } from "../lib/domain";
import { getProfiles } from "../storage/profiles";
import { getSettings } from "../storage/settings";
import { GLOBAL_KEY, SETTINGS_KEY, siteKey } from "../storage/keys";
import { composeRenderPlan, EMPTY_PLAN, type RenderPlan } from "../transformations/compose";
import type { RenderReport, Settings, SiteProfile } from "../types";
import { collectPageContext } from "./pageContext";
import { detectDistractions } from "./distractions";
import { DomEngine } from "./domEngine";
import { createGuard } from "./guard";
import { onSoftNavigation } from "./navigation";
import { ElementPicker } from "./picker/picker";
import { clearPreview, setPreview } from "./preview";
import { contextAlive } from "./runtime";
import { StyleEngine } from "./styleEngine";

declare global {
  interface Window {
    __stylelayerLoaded?: boolean;
  }
}

function boot(): void {
  if (window.__stylelayerLoaded) return; // registered script + on-demand injection
  window.__stylelayerLoaded = true;

  const domain = domainFromUrl(location.href);
  if (!domain) return;

  const styles = new StyleEngine();
  const dom = new DomEngine();
  const guard = createGuard();
  const picker = new ElementPicker(() => undefined);

  let site: SiteProfile | null = null;
  let global: SiteProfile | null = null;
  let settings: Settings | null = null;
  let plan: RenderPlan = EMPTY_PLAN;
  let blockedReasons: { selector: string; reason: string }[] = [];
  let domReady = document.readyState !== "loading";

  const render = () => {
    if (!settings) return;
    guard.reset();
    blockedReasons = [];
    plan = composeRenderPlan({
      site,
      global,
      path: location.pathname,
      enabledEverywhere: settings.enabledEverywhere,
      // Before DOMContentLoaded the guard can't see the page; it re-runs once the DOM is ready.
      allowOperation: (op, t) => {
        if (!domReady) return true;
        const reason = guard.check(op, t);
        if (reason) blockedReasons.push({ selector: op.selector, reason });
        return reason === null;
      },
    });
    styles.apply(plan.css);
    if (domReady) dom.apply(plan.classMappings, plan.features);
  };

  // After the extension is reloaded this script is orphaned: keep the styles already on
  // the page, stop the picker, and make no more extension calls.
  let orphaned = false;
  const checkAlive = () => {
    if (!orphaned && !contextAlive()) {
      orphaned = true;
      picker.stop();
    }
    return !orphaned;
  };

  const load = async () => {
    if (!checkAlive()) return;
    try {
      [{ site, global }, settings] = await Promise.all([getProfiles(domain), getSettings()]);
    } catch {
      checkAlive();
      return;
    }
    render();
  };

  void load();

  document.addEventListener(
    "DOMContentLoaded",
    () => {
      domReady = true;
      render();
    },
    { once: true },
  );

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    let dirty = false;
    if (changes[siteKey(domain)]) ((site = (changes[siteKey(domain)]!.newValue as SiteProfile) ?? null), (dirty = true));
    if (changes[siteKey(GLOBAL_KEY)]) ((global = (changes[siteKey(GLOBAL_KEY)]!.newValue as SiteProfile) ?? null), (dirty = true));
    if (changes[SETTINGS_KEY]) ((settings = { ...settings!, ...(changes[SETTINGS_KEY]!.newValue as Settings) }), (dirty = true));
    if (dirty) render();
  });

  onSoftNavigation(render); // page-scoped preferences depend on the path
  window.addEventListener("pageshow", (e) => e.persisted && void load());

  const report = (): RenderReport => ({
    domain,
    activeTransformations: plan.active.length,
    cssBytes: plan.css.length,
    matchedOperations: plan.operations.reduce((n, op) => {
      try {
        return n + document.querySelectorAll(op.selector).length;
      } catch {
        return n;
      }
    }, 0),
    blockedOperations: blockedReasons,
    appliedClassMappings: dom.appliedMappings,
    contrastFixes: dom.contrast.fixed,
    usingFallbackSheet: styles.usingFallback,
  });

  chrome.runtime.onMessage.addListener((message: ContentRequest, _sender, sendResponse) => {
    switch (message?.type) {
      case "content/ping":
        sendResponse({ ok: true, domain });
        break;
      case "content/getPageContext":
        sendResponse(collectPageContext());
        break;
      case "content/report":
        // Re-read storage first so the report reflects a write that just happened.
        void load().then(() => sendResponse(report()));
        return true;
      case "content/detectDistractions":
        sendResponse(detectDistractions());
        break;
      case "content/startPicker":
        picker.start();
        sendResponse({ ok: true });
        break;
      case "content/stopPicker":
        picker.stop();
        sendResponse({ ok: true });
        break;
      case "content/previewOperations":
        sendResponse({ matched: setPreview(message.operations) });
        break;
      case "content/clearPreview":
        clearPreview();
        sendResponse({ ok: true });
        break;
      default:
        return false;
    }
    return false;
  });
}

boot();
