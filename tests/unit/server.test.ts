/**
 * Backend tests. The AI provider is a test double implementing the same AIProvider
 * interface as the Claude adapter; the Claude adapter itself is tested against a
 * stubbed SDK client for its error/stop-reason handling.
 */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import Anthropic, { CredentialsError } from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it } from "vitest";
import { createApp, createContext } from "../../server/app";
import { loadConfig } from "../../server/config";
import { RateLimiter } from "../../server/lib/rateLimit";
import { UsageTracker } from "../../server/lib/usage";
import { ClaudeProvider } from "../../server/providers/claude";
import { ProviderError, type AIProvider, type StructuredRequest } from "../../server/providers/types";
import { verifyCatalogue } from "../../server/routes/reconstruct";
import { TransformPlanSchema as schema } from "../../src/ai/schema";

const EXT = "chrome-extension://abcdefghijklmnopabcdefghijklmnop";
const page = { url: "https://x.test/", title: "X", lang: "en", colorScheme: "light", baseStyles: { background: "", color: "", fontFamily: "", fontSize: "" }, landmarks: [], headings: [], structure: [], inventory: [] };

class FakeProvider implements AIProvider {
  name = "fake";
  model = "fake-model";
  calls: StructuredRequest<unknown>[] = [];
  constructor(private respond: (r: StructuredRequest<unknown>) => unknown) {}
  async generate<T>(req: StructuredRequest<T>) {
    this.calls.push(req as StructuredRequest<unknown>);
    const out = this.respond(req as StructuredRequest<unknown>);
    if (out instanceof Error) throw out;
    return { data: req.schema.parse(out), usage: { inputTokens: 10, outputTokens: 5, model: this.model }, toolResultsText: [] };
  }
}

let server: Server | null = null;
async function start(provider: AIProvider, env: Record<string, string> = {}) {
  const config = loadConfig({ ...env, DATA_DIR: "" } as NodeJS.ProcessEnv);
  const ctx = createContext({ ...config, dataDir: "" }, provider, new UsageTracker(null));
  server = createServer((req, res) => void createApp(ctx)(req, res));
  await new Promise<void>((r) => server!.listen(0, "127.0.0.1", r));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
afterEach(() => server?.close());

const post = (base: string, path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", Origin: EXT, ...headers }, body: JSON.stringify(body) });

const plan = { summary: "ok", tokens: [], typography: [], colors: [], spacing: [], layout: [], accessibility: [], css: "a{color:red} @import url(https://evil.test/x.css);", operations: [], risks: [], unsupported: [] };

describe("backend", () => {
  it("rejects web origins and accepts the extension", async () => {
    const base = await start(new FakeProvider(() => plan));
    expect((await fetch(base + "/health", { headers: { Origin: "https://evil.test" } })).status).toBe(403);
    expect((await fetch(base + "/health")).status).toBe(403);
    expect((await fetch(base + "/health", { headers: { Origin: EXT } })).status).toBe(200);
  });

  it("accepts the extension's Origin-less requests only with its client header", async () => {
    const base = await start(new FakeProvider(() => plan));
    expect((await fetch(base + "/health", { headers: { "X-StyleLayer-Client": "extension" } })).status).toBe(200);
    expect((await fetch(base + "/health", { headers: { "X-StyleLayer-Client": "other" } })).status).toBe(403);
    // A web page sending the header always sends its Origin too.
    expect((await fetch(base + "/health", { headers: { Origin: "https://evil.test", "X-StyleLayer-Client": "extension" } })).status).toBe(403);
  });

  it("enforces the optional backend token", async () => {
    const base = await start(new FakeProvider(() => plan), { BACKEND_TOKEN: "s3cret" });
    expect((await fetch(base + "/health", { headers: { Origin: EXT } })).status).toBe(401);
    expect((await fetch(base + "/health", { headers: { Origin: EXT, "X-StyleLayer-Token": "s3cret" } })).status).toBe(200);
  });

  it("validates requests and sanitises AI output before returning it", async () => {
    const fake = new FakeProvider(() => plan);
    const base = await start(fake);
    expect((await post(base, "/v1/transform", { prompt: "x" })).status).toBe(400);
    const res = await post(base, "/v1/transform", { prompt: "make it blue", mode: "custom", page, existingCss: "" });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { plan: { css: string } };
    expect(json.plan.css).not.toContain("evil.test");
    expect(fake.calls[0]!.prompt).toContain("make it blue");
  });

  it("returns a clear error when the AI output is invalid", async () => {
    const base = await start(new FakeProvider(() => ({ summary: 1, css: null })));
    const res = await post(base, "/v1/transform", { prompt: "make it blue", mode: "custom", page, existingCss: "" });
    expect(res.status).toBe(500);
  });

  it("maps provider errors (rate limit, refusal) to HTTP responses", async () => {
    const base = await start(new FakeProvider(() => new ProviderError("Claude is rate limiting requests.", 429, "rate_limited")));
    const res = await post(base, "/v1/transform", { prompt: "make it blue", mode: "custom", page, existingCss: "" });
    expect(res.status).toBe(429);
    expect(((await res.json()) as { code: string }).code).toBe("rate_limited");
  });

  it("rate-limits per client", async () => {
    const base = await start(new FakeProvider(() => plan), { RATE_LIMIT_PER_MINUTE: "2" });
    const body = { prompt: "make it blue", mode: "custom", page, existingCss: "" };
    expect((await post(base, "/v1/transform", body)).status).toBe(200);
    expect((await post(base, "/v1/transform", body)).status).toBe(200);
    const third = await post(base, "/v1/transform", body);
    expect(third.status).toBe(429);
    expect(third.headers.get("retry-after")).toBeTruthy();
  });

  it("refuses MCP reconstruction when no MCP server is configured", async () => {
    const base = await start(new FakeProvider(() => plan));
    const res = await post(base, "/v1/reconstruct", { prompt: "", page, designSystem: { source: "mcp" } });
    expect(res.status).toBe(400);
  });

  it("sends the design system's tokens to the model and strips CSS that uses invented ones", async () => {
    const manifest = {
      name: "Test DS",
      themes: [{ name: "light", tokens: { "--ds-blue": "#25f", "--ds-button-bg": "var(--ds-blue)" } }],
      components: [{ name: "Button", classes: { base: ["ds-button"] } }],
    };
    const provider = new FakeProvider(() => ({
      summary: "s",
      theme: "light",
      mappings: [],
      unmapped: [],
      css: "button { background: var(--ds-button-bg); color: var(--ds-invented); }",
      risks: [],
      catalogue: [],
    }));
    const base = await start(provider);
    const res = await post(base, "/v1/reconstruct", { prompt: "", page, designSystem: { source: "manifest", manifest } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { plan: { css: string; risks: string[] } };
    expect(body.plan.css).toContain("var(--ds-button-bg)");
    expect(body.plan.css).not.toContain("--ds-invented");
    expect(body.plan.risks.join(" ")).toMatch(/tokens Test DS doesn't define/);
    expect(provider.calls[0]!.prompt).toContain("--ds-button-bg");
  });

  it("refuses non-https design-system URLs", async () => {
    const base = await start(new FakeProvider(() => plan));
    const res = await post(base, "/v1/design-system/fetch", { manifestUrl: "http://example.com/ds.json" });
    expect(res.status).toBe(502);
    expect(((await res.json()) as { error: string }).error).toMatch(/https/);
  });
});

describe("verifyCatalogue (MCP grounding)", () => {
  it("keeps only names and classes present in tool results", () => {
    const evidence = ['{"components":[{"name":"Button","className":"ed-c-button"}]}'];
    expect(verifyCatalogue([{ name: "Button", classes: ["ed-c-button", "ed-c-fake"] }, { name: "Ghost", classes: ["x"] }], evidence)).toEqual([
      { name: "Button", classes: ["ed-c-button"] },
    ]);
    expect(verifyCatalogue([{ name: "Button", classes: ["ed-c-button"] }], [])).toEqual([]);
  });
});

describe("RateLimiter", () => {
  it("frees capacity after a minute", () => {
    let now = 0;
    const rl = new RateLimiter(1, () => now);
    expect(rl.take("a")).toBe(0);
    expect(rl.take("a")).toBeGreaterThan(0);
    now = 61_000;
    expect(rl.take("a")).toBe(0);
  });
});

describe("ClaudeProvider", () => {
  const providerWith = (impl: () => unknown) =>
    new ClaudeProvider("claude-opus-5-5", "medium", { beta: { messages: { parse: async () => impl() } } } as unknown as Anthropic);

  it("treats a refusal stop reason as a 422 and never returns content", async () => {
    const p = providerWith(() => ({ stop_reason: "refusal", parsed_output: null, content: [], usage: { input_tokens: 1, output_tokens: 1 }, model: "m" }));
    await expect(p.generate({ system: "", prompt: "", schema })).rejects.toMatchObject({ status: 422, code: "refused" });
  });
  it("treats missing parsed output as invalid", async () => {
    const p = providerWith(() => ({ stop_reason: "end_turn", parsed_output: null, content: [], usage: { input_tokens: 1, output_tokens: 1 }, model: "m" }));
    await expect(p.generate({ system: "", prompt: "", schema })).rejects.toMatchObject({ code: "invalid_output" });
  });
  it("collects MCP tool results as evidence", async () => {
    const p = providerWith(() => ({
      stop_reason: "end_turn",
      parsed_output: plan,
      content: [{ type: "mcp_tool_result", content: [{ type: "text", text: "Button ed-c-button" }], is_error: false, tool_use_id: "1" }],
      usage: { input_tokens: 3, output_tokens: 4 },
      model: "claude-opus-5-5",
    }));
    const r = await p.generate({ system: "", prompt: "", schema });
    expect(r.toolResultsText).toEqual(["Button ed-c-button"]);
    expect(r.usage).toEqual({ inputTokens: 3, outputTokens: 4, model: "claude-opus-5-5" });
  });
  it("maps SDK rate-limit errors", async () => {
    const p = providerWith(() => {
      throw new Anthropic.RateLimitError(429, { type: "error", error: { type: "rate_limit_error", message: "slow down" } }, "slow down", new Headers());
    });
    await expect(p.generate({ system: "", prompt: "", schema })).rejects.toMatchObject({ status: 429, code: "rate_limited" });
  });
  it("explains an empty credit balance in plain words", async () => {
    const p = providerWith(() => {
      throw new Anthropic.BadRequestError(400, { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } }, "Your credit balance is too low to access the Anthropic API.", new Headers());
    });
    await expect(p.generate({ system: "", prompt: "", schema })).rejects.toMatchObject({ status: 402, code: "no_credits" });
  });
  it("reports missing credentials as an auth problem, not invalid output", async () => {
    const p = providerWith(() => {
      throw new CredentialsError("Could not resolve authentication method.");
    });
    await expect(p.generate({ system: "", prompt: "", schema })).rejects.toMatchObject({ code: "auth" });
  });
});
