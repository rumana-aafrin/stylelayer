export const GLOBAL_KEY = "*";
export const SETTINGS_KEY = "settings";
export const siteKey = (domain: string) => `site:${domain}`;
export const historyKey = (domain: string) => `history:${domain}`;
export const isSiteKey = (key: string) => key.startsWith("site:");

export const LIMITS = {
  transformationsPerProfile: 40,
  redoDepth: 20,
  historyPerDomain: 100,
} as const;
