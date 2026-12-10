import { useCallback, useEffect, useState } from "react";
import { domainFromUrl, pathFromUrl } from "../lib/domain";

export interface ActiveTab {
  tabId: number | null;
  url: string | null;
  domain: string | null;
  path: string;
  /** True when Chrome hides the URL (no activeTab grant and no site access yet). */
  urlHidden: boolean;
  isWebPage: boolean;
}

const EMPTY: ActiveTab = { tabId: null, url: null, domain: null, path: "/", urlHidden: false, isWebPage: false };

/** `sidepanel.html?tabId=123` pins the panel to one tab (used by tests and for debugging). */
const pinnedTabId = (() => {
  const v = new URLSearchParams(location.search).get("tabId");
  return v ? Number(v) : null;
})();

export function useActiveTab(): ActiveTab & { refresh: () => void } {
  const [tab, setTab] = useState<ActiveTab>(EMPTY);

  const read = useCallback(async () => {
    const t = pinnedTabId !== null ? await chrome.tabs.get(pinnedTabId).catch(() => null) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    if (!t?.id) return setTab(EMPTY);
    const url = t.url ?? t.pendingUrl ?? null;
    const domain = domainFromUrl(url);
    setTab({
      tabId: t.id,
      url,
      domain,
      path: pathFromUrl(url),
      urlHidden: url === null,
      isWebPage: domain !== null,
    });
  }, []);

  useEffect(() => {
    void read();
    const onActivated = () => void read();
    const onUpdated = (id: number, info: chrome.tabs.OnUpdatedInfo) => {
      if (info.url !== undefined || info.status === "complete") void read();
      else if (pinnedTabId !== null && id === pinnedTabId) void read();
    };
    const onPermissions = () => void read();
    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.permissions.onAdded.addListener(onPermissions);
    chrome.permissions.onRemoved.addListener(onPermissions);
    window.addEventListener("focus", onActivated);
    return () => {
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.permissions.onAdded.removeListener(onPermissions);
      chrome.permissions.onRemoved.removeListener(onPermissions);
      window.removeEventListener("focus", onActivated);
    };
  }, [read]);

  return { ...tab, refresh: read };
}
