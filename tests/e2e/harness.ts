/**
 * E2E harness: a real Chromium with the dist-e2e extension loaded, a static fixture
 * site on two hosts (localhost and 127.0.0.1, both granted in the E2E manifest),
 * a third host (127.0.0.2) the extension has NO access to, and the real backend
 * app wired to a scripted test-double AI provider.
 */
import { test as base, chromium, type BrowserContext, type Page, type Worker } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import type { AddressInfo } from "node:net";
import { createApp, createContext } from "../../server/app";
import { loadConfig } from "../../server/config";
import { UsageTracker } from "../../server/lib/usage";
import { ProviderError, type AIProvider, type StructuredRequest } from "../../server/providers/types";

const ROOT = resolve(import.meta.dirname, "../..");
const EXT_DIR = join(ROOT, "dist-e2e");
const SITE = join(ROOT, "tests/fixtures/site");

export type Responder = (req: StructuredRequest<unknown>) => unknown;

/** Scripted AI provider used only in tests. Each test sets `respond`. */
export class ScriptedProvider implements AIProvider {
  name = "scripted";
  model = "scripted-model";
  respond: Responder = () => new ProviderError("No scripted response", 500, "internal");
  calls: StructuredRequest<unknown>[] = [];
  async generate<T>(req: StructuredRequest<T>) {
    this.calls.push(req as StructuredRequest<unknown>);
    const out = this.respond(req as StructuredRequest<unknown>);
    if (out instanceof Error) throw out;
    return { data: req.schema.parse(out), usage: { inputTokens: 1, outputTokens: 1, model: this.model }, toolResultsText: [] };
  }
}

function listen(server: Server, host: string): Promise<number> {
  return new Promise((r) => server.listen(0, host, () => r((server.address() as AddressInfo).port)));
}

function staticServer(port: () => number) {
  return createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0]!;
    // SPA deep links fall back to the app shell.
    const file = path.startsWith("/spa/") ? "spa.html" : path === "/" ? "article.html" : path.slice(1);
    try {
      let body = readFileSync(join(SITE, file), "utf8");
      if (file === "design-system.json") body = body.replaceAll("__PORT__", String(port()));
      const type = { ".html": "text/html", ".css": "text/css", ".json": "application/json" }[extname(file)] ?? "text/plain";
      res.writeHead(200, { "Content-Type": `${type}; charset=utf-8` });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });
}

interface Servers {
  sitePort: number;
  noAccessPort: number;
  backendUrl: string;
  provider: ScriptedProvider;
}

export interface Ext {
  context: BrowserContext;
  sw: Worker;
  id: string;
  userDataDir: string;
}

export async function launch(userDataDir: string): Promise<Ext> {
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${EXT_DIR}`, `--load-extension=${EXT_DIR}`],
  });
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  const id = new URL(sw.url()).host;
  // Wait until the background worker registered the content script for granted sites.
  for (let i = 0; i < 50; i++) {
    const n = await sw.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts()).length);
    if (n > 0) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  return { context, sw, id, userDataDir };
}

export const test = base.extend<{ ext: Ext; helpers: Helpers }, { servers: Servers }>({
  servers: [
    async ({}, use) => {
      const provider = new ScriptedProvider();
      let sitePort = 0;
      const site = staticServer(() => sitePort);
      sitePort = await listen(site, "127.0.0.1");
      const noAccess = staticServer(() => sitePort);
      const noAccessPort = await listen(noAccess, "127.0.0.2");
      const ctx = createContext({ ...loadConfig({} as NodeJS.ProcessEnv), dataDir: "" }, provider, new UsageTracker(null));
      const backend = createServer((req, res) => void createApp(ctx)(req, res));
      const backendPort = await listen(backend, "127.0.0.1");
      await use({ sitePort, noAccessPort, backendUrl: `http://127.0.0.1:${backendPort}`, provider });
      site.close();
      noAccess.close();
      backend.close();
    },
    { scope: "worker" },
  ],

  ext: async ({ servers }, use) => {
    const ext = await launch(mkdtempSync(join(tmpdir(), "stylelayer-e2e-")));
    await ext.sw.evaluate(async (backendUrl) => {
      await chrome.storage.local.set({ settings: { backendUrl, backendToken: "", aiConsent: true, consentedAt: Date.now(), enabledEverywhere: true, designSystem: { source: "none", manifestUrl: "", stylesheetUrls: [] } } });
    }, servers.backendUrl);
    servers.provider.calls = [];
    await use(ext);
    await ext.context.close().catch(() => undefined);
  },

  helpers: async ({ ext, servers }, use) => {
    await use(new Helpers(ext, servers));
  },
});

export class Helpers {
  constructor(
    public ext: Ext,
    public servers: Servers,
  ) {}

  url(path: string, host = "localhost") {
    return `http://${host}:${host === "127.0.0.2" ? this.servers.noAccessPort : this.servers.sitePort}${path}`;
  }

  async openSite(path = "/article.html", host = "localhost"): Promise<Page> {
    const page = await this.ext.context.newPage();
    await page.goto(this.url(path, host));
    return page;
  }

  async tabIdFor(page: Page): Promise<number> {
    const url = page.url();
    // Tabs on hosts without access have no readable URL, so fall back to the most recently opened tab.
    const id = await this.ext.sw.evaluate(async (u) => {
      const tabs = await chrome.tabs.query({});
      return tabs.find((t) => t.url === u)?.id ?? tabs.filter((t) => t.url === undefined).sort((a, b) => b.id! - a.id!)[0]?.id ?? null;
    }, url);
    if (id === null) throw new Error(`No tab for ${url}`);
    return id;
  }

  /** Opens the side panel UI pinned to a tab (sidepanel.html?tabId=…). */
  async openPanel(site: Page): Promise<Page> {
    const tabId = await this.tabIdFor(site);
    const panel = await this.ext.context.newPage();
    await panel.goto(`chrome-extension://${this.ext.id}/sidepanel.html?tabId=${tabId}`);
    await site.bringToFront();
    return panel;
  }

  styleOf(page: Page) {
    return page.evaluate(() => document.getElementById("stylelayer-style")?.textContent ?? "");
  }

  computed(page: Page, selector: string, prop: string) {
    return page.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
  }

  storage<T = unknown>(key: string): Promise<T> {
    return this.ext.sw.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key) as Promise<T>;
  }

  setStorage(items: Record<string, unknown>) {
    return this.ext.sw.evaluate(async (i) => chrome.storage.local.set(i), items);
  }
}

export { expect } from "@playwright/test";

/** A minimal valid transform plan for scripted responses. */
export function plan(over: Record<string, unknown> = {}) {
  return { summary: "Scripted change", tokens: [], typography: [], colors: [], spacing: [], layout: [], accessibility: [], css: "", operations: [], risks: [], unsupported: [], ...over };
}
