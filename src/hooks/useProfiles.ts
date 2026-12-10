import { useMemo } from "react";
import { GLOBAL_KEY, historyKey, siteKey } from "../storage/keys";
import { activeTransformations } from "../transformations/compose";
import type { HistoryEntry, SiteProfile } from "../types";
import { useStorageValue } from "./useStorageValue";

/** Live view of a domain's profile, the global profile and the domain's history. */
export function useProfiles(domain: string | null, path: string, enabledEverywhere: boolean) {
  const site = useStorageValue<SiteProfile | null>(domain ? siteKey(domain) : null, null);
  const global = useStorageValue<SiteProfile | null>(siteKey(GLOBAL_KEY), null);
  const history = useStorageValue<HistoryEntry[]>(domain ? historyKey(domain) : null, []);
  const active = useMemo(() => activeTransformations({ site, global, path, enabledEverywhere }), [site, global, path, enabledEverywhere]);
  const canUndo = (site?.transformations.length ?? 0) + (global?.transformations.length ?? 0) > 0;
  const canRedo = (site?.redo.length ?? 0) + (global?.redo.length ?? 0) > 0;
  return { site, global, history, active, canUndo, canRedo };
}
