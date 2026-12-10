import { useCallback, useEffect, useState } from "react";
import { sendToBackground } from "../lib/messages";
import { hasSiteAccess, requestSiteAccess, revokeSiteAccess } from "../services/access";
import type { ActiveTab } from "./useActiveTab";

export function useSiteAccess(tab: ActiveTab) {
  const [granted, setGranted] = useState<boolean | null>(null);

  const check = useCallback(async () => {
    setGranted(tab.url && tab.isWebPage ? await hasSiteAccess(tab.url) : false);
  }, [tab.url, tab.isWebPage]);

  useEffect(() => {
    void check();
    chrome.permissions.onAdded.addListener(check);
    chrome.permissions.onRemoved.addListener(check);
    return () => {
      chrome.permissions.onAdded.removeListener(check);
      chrome.permissions.onRemoved.removeListener(check);
    };
  }, [check]);

  const request = useCallback(async () => {
    if (!tab.domain || tab.tabId === null) return false;
    const ok = await requestSiteAccess(tab.domain);
    if (ok) await sendToBackground({ type: "bg/ensureAccess", tabId: tab.tabId });
    await check();
    return ok;
  }, [tab.domain, tab.tabId, check]);

  const revoke = useCallback(async () => {
    if (tab.domain) await revokeSiteAccess(tab.domain);
    await check();
  }, [tab.domain, check]);

  return { granted, request, revoke };
}
