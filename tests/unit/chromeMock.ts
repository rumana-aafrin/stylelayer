/** Minimal in-memory chrome.storage.local for unit-testing the storage layer. */
type Listener = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void;

export function installChromeMock() {
  let data: Record<string, unknown> = {};
  const listeners: Listener[] = [];
  const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));
  const emit = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>) => listeners.forEach((l) => l(changes, "local"));

  const local = {
    async get(keys: string | string[] | null) {
      if (keys === null) return clone(data);
      const list = Array.isArray(keys) ? keys : [keys];
      return Object.fromEntries(list.filter((k) => k in data).map((k) => [k, clone(data[k])]));
    },
    async set(items: Record<string, unknown>) {
      const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
      for (const [k, v] of Object.entries(items)) {
        changes[k] = { oldValue: data[k], newValue: clone(v) };
        data[k] = clone(v);
      }
      emit(changes);
    },
    async remove(keys: string | string[]) {
      const changes: Record<string, { oldValue?: unknown }> = {};
      for (const k of Array.isArray(keys) ? keys : [keys]) {
        changes[k] = { oldValue: data[k] };
        delete data[k];
      }
      emit(changes);
    },
  };
  (globalThis as unknown as { chrome: unknown }).chrome = {
    storage: { local, onChanged: { addListener: (l: Listener) => listeners.push(l), removeListener: () => undefined } },
  };
  return { reset: () => (data = {}), dump: () => data };
}
