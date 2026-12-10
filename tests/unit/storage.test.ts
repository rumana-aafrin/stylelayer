import { beforeEach, describe, expect, it } from "vitest";
import { installChromeMock } from "./chromeMock";

const mock = installChromeMock();
const store = await import("../../src/storage/profiles");
const { getHistory } = await import("../../src/storage/history");
const { LIMITS } = await import("../../src/storage/keys");

const input = (title: string, scope: { kind: "domain" } | { kind: "global" } | { kind: "page"; path: string } = { kind: "domain" }) => ({
  source: "preset" as const,
  mode: "custom" as const,
  title,
  prompt: title,
  summary: title,
  scope,
  css: `.${title}{}`,
  variables: [],
  htmlFilters: [],
  operations: [],
  classMappings: [],
  features: [],
});

beforeEach(() => mock.reset());

describe("profiles", () => {
  it("stores preferences per domain, with global ones separate", async () => {
    await store.addTransformation("a.com", input("one"));
    await store.addTransformation("a.com", input("everywhere", { kind: "global" }));
    const { site, global } = await store.getProfiles("a.com");
    expect(site?.transformations.map((t) => t.title)).toEqual(["one"]);
    expect(global?.transformations.map((t) => t.title)).toEqual(["everywhere"]);
    expect((await store.getProfiles("b.com")).site).toBeNull();
  });

  it("undo / redo restore the previous and next states", async () => {
    await store.addTransformation("a.com", input("one"));
    await store.addTransformation("a.com", input("two"));
    expect((await store.undo("a.com"))?.title).toBe("two");
    expect((await store.getProfile("a.com"))?.transformations.map((t) => t.title)).toEqual(["one"]);
    expect((await store.redo("a.com"))?.title).toBe("two");
    expect((await store.getProfile("a.com"))?.transformations.map((t) => t.title)).toEqual(["one", "two"]);
    // A new change clears the redo stack.
    await store.undo("a.com");
    await store.addTransformation("a.com", input("three"));
    expect(await store.redo("a.com")).toBeNull();
  });

  it("toggles, edits (incl. moving scope), deletes and resets", async () => {
    const t = await store.addTransformation("a.com", input("one"));
    await store.toggleTransformation("a.com", t.id);
    expect((await store.getProfile("a.com"))?.transformations[0]?.enabled).toBe(false);
    await store.replaceTransformation("a.com", t.id, { title: "renamed", scope: { kind: "global" } });
    expect((await store.getProfile("*"))?.transformations[0]?.title).toBe("renamed");
    expect(await store.getProfile("a.com")).toBeNull();
    await store.deleteTransformation("a.com", t.id);
    expect(await store.getProfile("*")).toBeNull();
    await store.addTransformation("a.com", input("x"));
    await store.resetSite("a.com");
    expect(await store.getProfile("a.com")).toBeNull();
  });

  it("records history with state references and keeps it bounded", async () => {
    const t = await store.addTransformation("a.com", input("one"));
    await store.toggleTransformation("a.com", t.id);
    const h = await getHistory("a.com");
    expect(h.map((e) => e.action)).toEqual(["add", "toggle"]);
    expect(h[0]!.prevState).toEqual([]);
    expect(h[0]!.nextState).toEqual([t.id]);
    expect(h[1]!.nextState).toEqual([]);
    for (let i = 0; i < LIMITS.historyPerDomain + 20; i++) await store.toggleTransformation("a.com", t.id);
    expect((await getHistory("a.com")).length).toBe(LIMITS.historyPerDomain);
  });

  it("caps transformations per profile", async () => {
    for (let i = 0; i < LIMITS.transformationsPerProfile + 5; i++) await store.addTransformation("a.com", input(`t${i}`));
    const p = await store.getProfile("a.com");
    expect(p?.transformations.length).toBe(LIMITS.transformationsPerProfile);
    expect(p?.transformations[0]?.title).toBe("t5");
  });
});

describe("legacy name migration", () => {
  it("rewrites Burndown-era CSS names in saved preferences and history, and nothing else", async () => {
    const { migrateLegacyNames } = await import("../../src/storage/migrate");
    await chrome.storage.local.set({
      "site:old.test": { transformations: [{ css: "a { color: var(--bd-accent); }", variables: [{ name: "--bd-accent", value: "red" }], htmlFilters: ["url(#bd-cvd-protanopia)"] }] },
      "history:old.test": [{ summary: "x", note: "data-bd-contrast" }],
      settings: { backendUrl: "http://localhost:8787", note: "--bd-keep" },
    });
    expect(await migrateLegacyNames()).toBe(2);
    const all = await chrome.storage.local.get(null);
    expect(JSON.stringify(all["site:old.test"])).not.toMatch(/--bd-|bd-cvd/);
    expect(JSON.stringify(all["site:old.test"])).toContain("var(--sl-accent)");
    expect(JSON.stringify(all["site:old.test"])).toContain("#sl-cvd-protanopia");
    expect(JSON.stringify(all["history:old.test"])).toContain("data-sl-contrast");
    expect((all.settings as { note: string }).note).toBe("--bd-keep"); // settings untouched
    expect(await migrateLegacyNames()).toBe(0); // idempotent
  });
});
