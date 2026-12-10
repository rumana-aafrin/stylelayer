import { originPatternsForDomain } from "../lib/domain";

export function originPatternFor(url: string): string | null {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.hostname}/*`; // match patterns ignore ports
  } catch {
    return null;
  }
}

export async function hasSiteAccess(url: string): Promise<boolean> {
  const pattern = originPatternFor(url);
  return pattern ? chrome.permissions.contains({ origins: [pattern] }) : false;
}

/** Shows Chrome's permission prompt for this domain and its subdomains. Must run in a click handler. */
export function requestSiteAccess(domain: string): Promise<boolean> {
  return chrome.permissions.request({ origins: originPatternsForDomain(domain) });
}

export function revokeSiteAccess(domain: string): Promise<boolean> {
  return chrome.permissions.remove({ origins: originPatternsForDomain(domain) });
}
