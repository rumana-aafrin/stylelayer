import { useCallback } from "react";
import { SETTINGS_KEY } from "../storage/keys";
import { DEFAULT_SETTINGS, updateSettings } from "../storage/settings";
import type { Settings } from "../types";
import { useStorageValue } from "./useStorageValue";

export function useSettings() {
  const stored = useStorageValue<Partial<Settings> | null>(SETTINGS_KEY, null);
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...stored,
    designSystem: { ...DEFAULT_SETTINGS.designSystem, ...stored?.designSystem },
  };
  const update = useCallback((patch: Partial<Settings>) => updateSettings(patch), []);
  return { settings, update };
}
