/**
 * Server-side fetching of design-system resources (manifest JSON, stylesheets).
 * Restricted to https (or http on localhost for local development), with a timeout,
 * a size cap and no credentials. Responses are treated as untrusted data.
 */
import { sanitizeCss } from "../../src/lib/sanitizeCss";

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export class FetchError extends Error {}

export function assertFetchable(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new FetchError(`Invalid URL: ${raw.slice(0, 100)}`);
  }
  const local = LOCAL_HOSTS.has(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    throw new FetchError(`Only https URLs are allowed (or http://localhost): ${url.origin}`);
  }
  if (url.username || url.password) throw new FetchError("URLs with credentials are not allowed.");
  return url;
}

export async function fetchText(raw: string, accept: string): Promise<string> {
  const url = assertFetchable(raw);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { Accept: accept }, redirect: "follow", signal: controller.signal, credentials: "omit" });
    if (!res.ok) throw new FetchError(`${url.origin}${url.pathname} returned HTTP ${res.status}`);
    assertFetchable(res.url || url.href); // redirects must stay within policy too
    const text = await res.text();
    if (text.length > MAX_BYTES) throw new FetchError(`${url.pathname} is larger than 2 MB.`);
    return text;
  } catch (err) {
    if (err instanceof FetchError) throw err;
    throw new FetchError(`Couldn't fetch ${url.origin}${url.pathname}: ${(err as Error).name === "AbortError" ? "timed out" : (err as Error).message}`);
  } finally {
    clearTimeout(timer);
  }
}

/** Rewrites relative url() references to absolute ones so they resolve against the stylesheet, not the page. */
export function absolutizeCssUrls(css: string, base: string): string {
  return css.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (match, quote: string, target: string) => {
    const t = target.trim();
    if (!t || t.startsWith("data:") || t.startsWith("#")) return match;
    try {
      return `url(${quote}${new URL(t, base).href}${quote})`;
    } catch {
      return match;
    }
  });
}

const IMPORT_RE = /@import\s+(?:url\(\s*)?['"]?([^'")\s;]+)['"]?\s*\)?[^;]*;/gi;

/**
 * Fetches stylesheets, inlines one level of @import from allowed origins, resolves
 * relative URLs and sanitises the result. Only the stylesheets' own origins may be
 * referenced by url() afterwards (fonts, images).
 */
export async function loadStylesheets(urls: string[]): Promise<{ css: string; allowedOrigins: string[] }> {
  const origins = new Set(urls.map((u) => assertFetchable(u).origin));
  const parts: string[] = [];
  for (const u of urls) {
    let css = await fetchText(u, "text/css");
    const imports = [...css.matchAll(IMPORT_RE)].map((m) => new URL(m[1]!, u).href).slice(0, 10);
    const inlined: string[] = [];
    for (const imp of imports) {
      if (!origins.has(new URL(imp).origin)) continue;
      inlined.push(absolutizeCssUrls(await fetchText(imp, "text/css"), imp));
    }
    css = absolutizeCssUrls(css.replace(IMPORT_RE, ""), u);
    parts.push(`/* ${u} */\n${inlined.join("\n")}\n${css}`);
  }
  const allowedOrigins = [...origins];
  return { css: sanitizeCss(parts.join("\n\n"), { maxLength: 800_000, allowedUrlOrigins: allowedOrigins }), allowedOrigins };
}
