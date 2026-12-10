import { afterEach, describe, expect, it } from "vitest";
import { contextAlive, sendToExtension, STALE_MESSAGE } from "../../src/content/runtime";

const g = globalThis as unknown as { chrome?: unknown };
afterEach(() => delete g.chrome);

describe("orphaned content script (extension reloaded)", () => {
  it("rejects instead of throwing synchronously once the context is invalidated", async () => {
    g.chrome = { runtime: { id: undefined, sendMessage: () => { throw new Error("Extension context invalidated."); } } };
    expect(contextAlive()).toBe(false);
    await expect(sendToExtension({ type: "bg/pickerClosed" })).rejects.toThrow(STALE_MESSAGE);
  });

  it("turns a sendMessage throw into a friendly rejection", async () => {
    let id: string | undefined = "abc";
    g.chrome = { runtime: { get id() { return id; }, sendMessage: () => { id = undefined; throw new Error("Extension context invalidated."); } } };
    await expect(sendToExtension({ type: "x" })).rejects.toThrow(STALE_MESSAGE);
  });

  it("passes messages through while the extension is alive", async () => {
    g.chrome = { runtime: { id: "abc", sendMessage: async () => ({ ok: true }) } };
    await expect(sendToExtension({ type: "x" })).resolves.toEqual({ ok: true });
  });
});
