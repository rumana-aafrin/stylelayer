import { createId } from "../lib/ids";
import type { HistoryAction, HistoryEntry, SiteProfile, Transformation } from "../types";
import { historyKey, LIMITS } from "./keys";

export const activeIds = (profile: SiteProfile | null): string[] =>
  profile ? profile.transformations.filter((t) => t.enabled && !profile.paused).map((t) => t.id) : [];

export async function getHistory(domain: string): Promise<HistoryEntry[]> {
  const key = historyKey(domain);
  return ((await chrome.storage.local.get(key))[key] as HistoryEntry[] | undefined) ?? [];
}

export async function appendHistory(
  domain: string,
  action: HistoryAction,
  t: Pick<Transformation, "id" | "title" | "prompt" | "summary"> | null,
  prev: SiteProfile | null,
  next: SiteProfile | null,
  summaryOverride?: string,
): Promise<void> {
  const entry: HistoryEntry = {
    id: createId(),
    domain,
    action,
    transformationId: t?.id ?? null,
    title: t?.title ?? (action === "reset" ? "Reset website" : action),
    prompt: t?.prompt ?? null,
    summary: summaryOverride ?? t?.summary ?? "",
    timestamp: Date.now(),
    prevState: activeIds(prev),
    nextState: activeIds(next),
  };
  const list = await getHistory(domain);
  // Bounded: oldest entries are dropped.
  const trimmed = [...list, entry].slice(-LIMITS.historyPerDomain);
  await chrome.storage.local.set({ [historyKey(domain)]: trimmed });
}

export async function clearHistory(domain: string): Promise<void> {
  await chrome.storage.local.remove(historyKey(domain));
}
