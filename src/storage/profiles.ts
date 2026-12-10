/**
 * Per-domain (and global) preference storage over chrome.storage.local.
 *
 * Storage is the single source of truth. The side panel and background write here;
 * every content script re-renders from here via chrome.storage.onChanged. That is
 * what makes preferences survive navigation, refreshes and browser restarts.
 */
import { createId } from "../lib/ids";
import type { SiteProfile, Transformation } from "../types";
import { appendHistory } from "./history";
import { GLOBAL_KEY, isSiteKey, LIMITS, siteKey } from "./keys";
import { withLock } from "./lock";

export type NewTransformation = Omit<Transformation, "id" | "createdAt" | "updatedAt" | "enabled">;

const emptyProfile = (key: string): SiteProfile => ({ key, paused: false, transformations: [], redo: [], updatedAt: Date.now() });

/** Global-scope transformations live in the "*" profile; everything else under the domain. */
const profileKeyFor = (domain: string, t: Pick<Transformation, "scope">) => (t.scope.kind === "global" ? GLOBAL_KEY : domain);

export async function getProfile(key: string): Promise<SiteProfile | null> {
  const k = siteKey(key);
  return ((await chrome.storage.local.get(k))[k] as SiteProfile | undefined) ?? null;
}

export async function getProfiles(domain: string): Promise<{ site: SiteProfile | null; global: SiteProfile | null }> {
  const keys = [siteKey(domain), siteKey(GLOBAL_KEY)];
  const result = await chrome.storage.local.get(keys);
  return { site: (result[keys[0]!] as SiteProfile) ?? null, global: (result[keys[1]!] as SiteProfile) ?? null };
}

async function write(profile: SiteProfile): Promise<SiteProfile> {
  const next = { ...profile, updatedAt: Date.now() };
  if (next.transformations.length === 0 && next.redo.length === 0 && !next.paused) {
    await chrome.storage.local.remove(siteKey(next.key));
  } else {
    await chrome.storage.local.set({ [siteKey(next.key)]: next });
  }
  return next;
}

async function mutate(key: string, fn: (p: SiteProfile) => SiteProfile): Promise<{ prev: SiteProfile | null; next: SiteProfile }> {
  return withLock(async () => {
    const prev = await getProfile(key);
    const next = await write(fn(prev ?? emptyProfile(key)));
    return { prev, next };
  });
}

export async function addTransformation(domain: string, input: NewTransformation): Promise<Transformation> {
  const now = Date.now();
  const t: Transformation = { ...input, id: createId(), createdAt: now, updatedAt: now, enabled: true };
  const key = profileKeyFor(domain, t);
  const { prev, next } = await mutate(key, (p) => ({
    ...p,
    paused: false,
    redo: [], // a new change invalidates the redo stack
    transformations: [...p.transformations, t].slice(-LIMITS.transformationsPerProfile),
  }));
  await appendHistory(domain, "add", t, prev, next);
  return t;
}

/** Replace an existing transformation's content (Edit / Reapply), keeping its id and position. */
export async function replaceTransformation(
  domain: string,
  id: string,
  patch: Partial<NewTransformation>,
  action: "edit" | "reapply" = "edit",
): Promise<Transformation | null> {
  const location = await findTransformation(domain, id);
  if (!location) return null;
  let updated: Transformation | null = null;
  const fromKey = location.key;
  const toKey = patch.scope ? profileKeyFor(domain, { scope: patch.scope }) : fromKey;

  if (fromKey === toKey) {
    const { prev, next } = await mutate(fromKey, (p) => ({
      ...p,
      transformations: p.transformations.map((t) => (t.id === id ? (updated = { ...t, ...patch, updatedAt: Date.now() }) : t)),
    }));
    if (updated) await appendHistory(domain, action, updated, prev, next);
  } else {
    // Scope moved between site and global profiles.
    updated = { ...location.transformation, ...patch, updatedAt: Date.now() };
    const { prev } = await mutate(fromKey, (p) => ({ ...p, transformations: p.transformations.filter((t) => t.id !== id) }));
    const { next } = await mutate(toKey, (p) => ({ ...p, transformations: [...p.transformations, updated!] }));
    await appendHistory(domain, action, updated, prev, next);
  }
  return updated;
}

export async function findTransformation(domain: string, id: string): Promise<{ key: string; transformation: Transformation } | null> {
  const { site, global } = await getProfiles(domain);
  for (const p of [site, global]) {
    const t = p?.transformations.find((x) => x.id === id);
    if (p && t) return { key: p.key, transformation: t };
  }
  return null;
}

export async function toggleTransformation(domain: string, id: string): Promise<void> {
  const location = await findTransformation(domain, id);
  if (!location) return;
  let changed: Transformation | null = null;
  const { prev, next } = await mutate(location.key, (p) => ({
    ...p,
    transformations: p.transformations.map((t) => (t.id === id ? (changed = { ...t, enabled: !t.enabled, updatedAt: Date.now() }) : t)),
  }));
  if (changed) await appendHistory(domain, "toggle", changed, prev, next, (changed as Transformation).enabled ? "Enabled" : "Disabled");
}

export async function deleteTransformation(domain: string, id: string): Promise<void> {
  const location = await findTransformation(domain, id);
  if (!location) return;
  const { prev, next } = await mutate(location.key, (p) => ({ ...p, transformations: p.transformations.filter((t) => t.id !== id) }));
  await appendHistory(domain, "delete", location.transformation, prev, next);
}

/** Undo the most recent change on this site (site, page or global scope). */
export async function undo(domain: string): Promise<Transformation | null> {
  const { site, global } = await getProfiles(domain);
  const candidates = [site, global]
    .filter((p): p is SiteProfile => !!p && p.transformations.length > 0)
    .map((p) => ({ p, t: p.transformations[p.transformations.length - 1]! }))
    .sort((a, b) => b.t.updatedAt - a.t.updatedAt);
  const top = candidates[0];
  if (!top) return null;
  const { prev, next } = await mutate(top.p.key, (p) => ({
    ...p,
    transformations: p.transformations.slice(0, -1),
    redo: [...p.redo, top.t].slice(-LIMITS.redoDepth),
  }));
  await appendHistory(domain, "undo", top.t, prev, next);
  return top.t;
}

export async function redo(domain: string): Promise<Transformation | null> {
  const { site, global } = await getProfiles(domain);
  const candidates = [site, global]
    .filter((p): p is SiteProfile => !!p && p.redo.length > 0)
    .map((p) => ({ p, t: p.redo[p.redo.length - 1]! }))
    .sort((a, b) => b.t.updatedAt - a.t.updatedAt);
  const top = candidates[0];
  if (!top) return null;
  const restored = { ...top.t, updatedAt: Date.now() };
  const { prev, next } = await mutate(top.p.key, (p) => ({
    ...p,
    transformations: [...p.transformations, restored],
    redo: p.redo.slice(0, -1),
  }));
  await appendHistory(domain, "redo", restored, prev, next);
  return restored;
}

export async function setPaused(domain: string, paused: boolean): Promise<void> {
  const { prev, next } = await mutate(domain, (p) => ({ ...p, paused }));
  await appendHistory(domain, paused ? "pause" : "resume", null, prev, next, paused ? "Transformations paused" : "Transformations resumed");
}

/** Reset: forget every site- and page-level preference for this domain. Global preferences are kept. */
export async function resetSite(domain: string): Promise<void> {
  const prev = await getProfile(domain);
  await withLock(() => chrome.storage.local.remove(siteKey(domain)));
  await appendHistory(domain, "reset", null, prev, null, "All site and page changes removed");
}

export async function listProfiles(): Promise<SiteProfile[]> {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all)
    .filter(([k]) => isSiteKey(k))
    .map(([, v]) => v as SiteProfile)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
