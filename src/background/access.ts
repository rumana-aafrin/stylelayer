/**
 * User-approved site access.
 *
 * The manifest requests no host permissions up front. When the user enables
 * StyleLayer on a site, the side panel calls chrome.permissions.request for that
 * domain (a Chrome prompt the user must approve). This module keeps the
 * registered content script in sync with the set of approved sites, so
 * preferences apply automatically on every later visit, and only there.
 */
const SCRIPT_ID = "stylelayer-content";

/** Origins the user granted for websites (backend URLs are not host permissions). */
export async function grantedSiteOrigins(): Promise<string[]> {
  const { origins = [] } = await chrome.permissions.getAll();
  return origins.filter((o) => /^(\*|https?):\/\//.test(o));
}

export async function syncContentScripts(): Promise<void> {
  const origins = await grantedSiteOrigins();
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  if (origins.length === 0) {
    if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
    return;
  }
  const script: chrome.scripting.RegisteredContentScript = {
    id: SCRIPT_ID,
    js: ["content.js"],
    matches: origins,
    runAt: "document_start",
    allFrames: false,
    persistAcrossSessions: true,
  };
  if (existing.length) await chrome.scripting.updateContentScripts([script]);
  else await chrome.scripting.registerContentScripts([script]);
}

export async function hasAccess(url: string): Promise<boolean> {
  try {
    const u = new URL(url);
    // Match patterns ignore ports, so http://localhost:5173 is covered by http://localhost/*.
    return await chrome.permissions.contains({ origins: [`${u.protocol}//${u.hostname}/*`] });
  } catch {
    return false;
  }
}

/** Injects the content script into an already-open tab (e.g. right after access was granted). */
export async function ensureInjected(tabId: number): Promise<boolean> {
  try {
    await chrome.tabs.sendMessage(tabId, { type: "content/ping" });
    return false;
  } catch {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
    return true;
  }
}
