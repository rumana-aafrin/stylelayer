import { useEffect, useState } from "react";

/** Subscribes to one chrome.storage.local key. */
export function useStorageValue<T>(key: string | null, fallback: T): T {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    if (!key) return setValue(fallback);
    let alive = true;
    void chrome.storage.local.get(key).then((r) => alive && setValue((r[key] as T) ?? fallback));
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "local" && changes[key]) setValue((changes[key].newValue as T) ?? fallback);
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => {
      alive = false;
      chrome.storage.onChanged.removeListener(onChanged);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return value;
}
