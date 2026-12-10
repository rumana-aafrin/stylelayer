import type { Settings } from "../types";
import { SETTINGS_KEY } from "./keys";

export const DEFAULT_SETTINGS: Settings = {
  backendUrl: "http://localhost:8787",
  backendToken: "",
  aiConsent: false,
  consentedAt: null,
  enabledEverywhere: true,
  designSystem: { source: "none", manifestUrl: "", stylesheetUrls: [] },
};

export async function getSettings(): Promise<Settings> {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  const stored = (result[SETTINGS_KEY] ?? {}) as Partial<Settings>;
  return { ...DEFAULT_SETTINGS, ...stored, designSystem: { ...DEFAULT_SETTINGS.designSystem, ...stored.designSystem } };
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}
