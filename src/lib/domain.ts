/** Normalise a URL to the key preferences are stored under ("www." is ignored). */
export function domainFromUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== "http:" && protocol !== "https:") return null;
    if (isRestrictedHost(hostname)) return null;
    return hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

/** Hosts Chrome never lets extensions script. */
export function isRestrictedHost(hostname: string): boolean {
  return hostname === "chromewebstore.google.com" || (hostname === "chrome.google.com");
}

export function pathFromUrl(url: string | undefined | null): string {
  if (!url) return "/";
  try {
    return new URL(url).pathname || "/";
  } catch {
    return "/";
  }
}

/** Match patterns requested when the user grants access to a site (domain + subdomains). */
export function originPatternsForDomain(domain: string): string[] {
  return [`*://${domain}/*`, `*://*.${domain}/*`];
}
