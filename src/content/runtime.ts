/**
 * When the extension is reloaded or updated, content scripts already running in open tabs
 * are orphaned: every chrome.runtime / chrome.storage call then throws "Extension context
 * invalidated". These helpers let the old script notice that and fail quietly instead.
 */
export const STALE_MESSAGE = "StyleLayer was updated. Reload this page to keep using it here.";

export function contextAlive(): boolean {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

/** chrome.runtime.sendMessage that rejects (never throws synchronously) once the context is gone. */
export function sendToExtension<T>(message: unknown): Promise<T> {
  if (!contextAlive()) return Promise.reject(new Error(STALE_MESSAGE));
  try {
    return (chrome.runtime.sendMessage(message) as Promise<T>).catch((err: unknown) => {
      throw contextAlive() ? err : new Error(STALE_MESSAGE);
    });
  } catch {
    return Promise.reject(new Error(STALE_MESSAGE));
  }
}
