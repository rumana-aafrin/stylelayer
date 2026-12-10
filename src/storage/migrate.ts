/**
 * One-time storage migration from the extension's former name (Burndown, v0.2.0).
 * Saved transformations stored CSS variables as --bd-*, element markers as data-bd-*
 * and colour-vision filter ids as bd-cvd-*. They are now --sl-*, data-sl-* and sl-cvd-*.
 * Runs on install/update; it's a no-op once nothing old is left.
 */
const RENAMES: [string, string][] = [
  ["--bd-", "--sl-"],
  ["data-bd-", "data-sl-"],
  ["bd-cvd-", "sl-cvd-"],
];

export async function migrateLegacyNames(): Promise<number> {
  const all = await chrome.storage.local.get(null);
  const updates: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(all)) {
    if (!key.startsWith("site:") && !key.startsWith("history:")) continue;
    const before = JSON.stringify(value);
    let after = before;
    for (const [a, b] of RENAMES) after = after.split(a).join(b);
    if (after !== before) updates[key] = JSON.parse(after);
  }
  if (Object.keys(updates).length) await chrome.storage.local.set(updates);
  return Object.keys(updates).length;
}
