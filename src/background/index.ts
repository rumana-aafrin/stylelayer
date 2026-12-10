/**
 * Background service worker: side panel wiring, site-access sync and the message
 * router. It is the only part of the extension that talks to the backend.
 */
import { createId } from "../lib/ids";
import { domainFromUrl, pathFromUrl } from "../lib/domain";
import { errorMessage } from "../lib/errors";
import type { BackgroundRequest, BackgroundResponses, Broadcast } from "../lib/messages";
import { addTransformation } from "../storage/profiles";
import { OPERATION_KINDS } from "../types";
import { checkSelector } from "../lib/selectors";
import { ensureInjected, hasAccess, syncContentScripts } from "./access";
import { backend } from "./backendClient";
import { runReconstruct, runTransform } from "./pipeline";
import { migrateLegacyNames } from "../storage/migrate";

// The toolbar button opens the side panel for the current tab. Opening it from
// action.onClicked (not openPanelOnActionClick) also grants activeTab, which lets
// the panel read that tab's URL without the broad "tabs" permission.
chrome.action.onClicked.addListener((tab) => {
  if (tab.windowId !== undefined) void chrome.sidePanel.open({ windowId: tab.windowId });
});

chrome.runtime.onInstalled.addListener(() => {
  void migrateLegacyNames().catch(() => undefined);
  void syncContentScripts();
});
chrome.runtime.onStartup.addListener(() => void syncContentScripts());
chrome.permissions.onAdded.addListener(() => void syncContentScripts());
chrome.permissions.onRemoved.addListener(() => void syncContentScripts());

type Handler<T extends BackgroundRequest["type"]> = (
  msg: Extract<BackgroundRequest, { type: T }>,
  sender: chrome.runtime.MessageSender,
) => Promise<BackgroundResponses[T]>;

const wrap = async <T>(fn: () => Promise<T>) => {
  try {
    return { ok: true as const, data: await fn() };
  } catch (err) {
    return { ok: false as const, error: errorMessage(err) };
  }
};

const fromPanel: { [K in BackgroundRequest["type"]]?: Handler<K> } = {
  "bg/transform": (m) => runTransform(m.job),
  "bg/reconstruct": (m) => runReconstruct(m.job),
  "bg/backendStatus": () => wrap(() => backend.status()),
  "bg/usage": () => wrap(() => backend.usage()),
  "bg/testDesignSystem": () => wrap(() => backend.testDesignSystemMcp()),
  "bg/ensureAccess": (m) => wrap(async () => ({ injected: await ensureInjected(m.tabId) })),
};

/** Messages accepted from content scripts. The page's domain comes from sender.tab, never from the payload. */
const fromContent: { [K in BackgroundRequest["type"]]?: Handler<K> } = {
  "bg/pickerSaveRule": (m, sender) =>
    wrap(async () => {
      const url = sender.tab?.url;
      const domain = domainFromUrl(url);
      if (!url || !domain || !(await hasAccess(url))) throw new Error("No access to this site.");
      const operations = m.operations
        .filter((o) => (OPERATION_KINDS as readonly string[]).includes(o.op) && checkSelector(o.selector).ok)
        .slice(0, 10)
        .map((o) => ({ ...o, reason: "Selected by you" }));
      if (operations.length === 0) throw new Error("Nothing valid to save.");
      const label = String(m.label).slice(0, 60);
      const t = await addTransformation(domain, {
        source: "manual",
        mode: "custom",
        title: `${operations.map((o) => o.op).join(" + ")}: ${label}`,
        prompt: "Manual element rule",
        summary: `Applies ${operations.map((o) => o.op).join(", ")} to ${operations[0]!.selector}`,
        scope: m.scope === "page" ? { kind: "page", path: pathFromUrl(url) } : { kind: "domain" },
        css: "",
        variables: [],
        htmlFilters: [],
        operations,
        classMappings: [],
        features: [],
      });
      return { id: t.id };
    }),
  "bg/pickerAiChange": async (m, sender) => {
    const tabId = sender.tab?.id;
    const check = checkSelector(m.selector);
    if (tabId === undefined || !check.ok) return { stage: "failed", message: "Invalid element." };
    return runTransform({
      jobId: createId(),
      tabId,
      prompt: String(m.prompt).slice(0, 500),
      mode: "custom",
      scope: { kind: "domain" },
      targetSelector: check.selector,
    });
  },
  "bg/pickerClosed": async () => {
    const b: Broadcast = { type: "broadcast/pickerClosed" };
    chrome.runtime.sendMessage(b).catch(() => undefined);
    return { ok: true };
  },
};

chrome.runtime.onMessage.addListener((message: BackgroundRequest, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !message?.type) return false;
  // Extension pages (the side panel, even when opened as a tab) vs content scripts in web pages.
  const isExtensionPage = sender.url?.startsWith(chrome.runtime.getURL("")) ?? false;
  const table = isExtensionPage ? fromPanel : fromContent;
  const handler = table[message.type] as Handler<typeof message.type> | undefined;
  if (!handler) return false;
  handler(message as never, sender)
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, stage: "failed", error: errorMessage(err), message: errorMessage(err) }));
  return true;
});
