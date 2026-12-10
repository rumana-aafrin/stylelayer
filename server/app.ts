/**
 * The StyleLayer backend: a small HTTP service that keeps AI credentials off the client.
 *
 * Security model
 * - Binds to 127.0.0.1 by default.
 * - Only Chrome extension origins are accepted (optionally a fixed list of extension IDs);
 *   web pages can't call it even though it listens on localhost.
 * - Optional shared token (BACKEND_TOKEN) for an extra check.
 * - Request bodies are size-limited and schema-validated; AI output is schema-validated
 *   and sanitised before it's returned.
 * - Per-client rate limit + daily request cap; usage is tracked.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import type { ServerConfig } from "./config";
import { HttpError, readJson, sendJson } from "./lib/http";
import { RateLimiter } from "./lib/rateLimit";
import { UsageTracker } from "./lib/usage";
import { ProviderError, type AIProvider } from "./providers/types";
import { handleDesignSystemFetch } from "./routes/designSystem";
import { handleDesignSystemTest, handleReconstruct } from "./routes/reconstruct";
import { handleTransform } from "./routes/transform";

export interface AppContext {
  config: ServerConfig;
  provider: AIProvider;
  usage: UsageTracker;
  limiter: RateLimiter;
}

export function createContext(config: ServerConfig, provider: AIProvider, usage = new UsageTracker(config.dataDir)): AppContext {
  return { config, provider, usage, limiter: new RateLimiter(config.limits.perMinute) };
}

/**
 * Chrome omits the Origin header on an extension's GET requests to a host the extension has
 * host access to (e.g. when the user enabled StyleLayer on a localhost site). Such requests
 * carry X-StyleLayer-Client instead. A web page can't send a custom header without CORS,
 * and CORS requests always carry Origin, so "no Origin + this header" never comes from a page.
 */
function callerAllowed(ctx: AppContext, req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (originAllowed(ctx, origin)) return true;
  return origin === undefined && req.headers["x-stylelayer-client"] === "extension";
}

function originAllowed(ctx: AppContext, origin: string | undefined): boolean {
  if (ctx.config.allowAnyOrigin) return true;
  if (!origin) return false;
  const m = origin.match(/^chrome-extension:\/\/([a-p]{32})$/);
  if (!m) return false;
  return ctx.config.allowedExtensionIds.length === 0 || ctx.config.allowedExtensionIds.includes(m[1]!);
}

function tokenValid(ctx: AppContext, provided: string | string[] | undefined): boolean {
  const expected = ctx.config.backendToken;
  if (!expected) return true;
  if (typeof provided !== "string") return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Route = (ctx: AppContext, body: unknown) => Promise<unknown>;
const AI_ROUTES: Record<string, Route> = {
  "/v1/transform": handleTransform,
  "/v1/reconstruct": handleReconstruct,
  "/v1/design-system/test": (ctx) => handleDesignSystemTest(ctx),
};
const PLAIN_POST: Record<string, Route> = { "/v1/design-system/fetch": handleDesignSystemFetch };

export function createApp(ctx: AppContext) {
  return async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const origin = req.headers.origin;
    const cors: Record<string, string> = originAllowed(ctx, origin) && origin
      ? { "Access-Control-Allow-Origin": origin, Vary: "Origin", "Access-Control-Allow-Headers": "Content-Type, X-StyleLayer-Token, X-StyleLayer-Client", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "600" }
      : {};
    const path = (req.url ?? "/").split("?")[0]!;

    try {
      if (req.method === "OPTIONS") {
        res.writeHead(originAllowed(ctx, origin) ? 204 : 403, cors);
        res.end();
        return;
      }
      if (!callerAllowed(ctx, req)) throw new HttpError(403, "Only the StyleLayer extension may call this backend.", "forbidden_origin");
      if (!tokenValid(ctx, req.headers["x-stylelayer-token"])) throw new HttpError(401, "Backend token missing or wrong (Settings → AI backend).", "bad_token");

      if (req.method === "GET" && path === "/health") {
        const mcp = ctx.config.designSystemMcp;
        return sendJson(res, 200, {
          provider: ctx.provider.name,
          model: ctx.provider.model,
          designSystemMcp: { configured: !!mcp, name: mcp?.name ?? null },
          limits: { perMinute: ctx.config.limits.perMinute, perDay: ctx.config.limits.perDay },
        }, cors);
      }
      if (req.method === "GET" && path === "/v1/usage") {
        const u = ctx.usage.summary();
        return sendJson(res, 200, { day: u.day, requests: u.requests, inputTokens: u.inputTokens, outputTokens: u.outputTokens, limitPerDay: ctx.config.limits.perDay }, cors);
      }

      if (req.method === "POST" && (AI_ROUTES[path] || PLAIN_POST[path])) {
        const body = await readJson(req, ctx.config.limits.maxBodyBytes);
        if (AI_ROUTES[path]) {
          const wait = ctx.limiter.take(origin ?? "unknown");
          if (wait > 0) throw new HttpError(429, `Too many requests. Try again in ${wait}s.`, "rate_limited", { "Retry-After": String(wait) });
          if (ctx.usage.requestsToday >= ctx.config.limits.perDay) throw new HttpError(429, "Daily AI request limit reached (DAILY_REQUEST_LIMIT).", "rate_limited");
          ctx.usage.countRequest();
        }
        const result = await (AI_ROUTES[path] ?? PLAIN_POST[path])!(ctx, body);
        return sendJson(res, 200, result, cors);
      }
      throw new HttpError(404, "Not found", "not_found");
    } catch (err) {
      if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message, code: err.code }, { ...cors, ...err.headers });
      if (err instanceof ProviderError) return sendJson(res, err.status, { error: err.message, code: err.code }, cors);
      console.error("[stylelayer] unexpected error", err);
      return sendJson(res, 500, { error: "Internal error in the StyleLayer backend.", code: "internal" }, cors);
    }
  };
}

export function startServer(ctx: AppContext) {
  const handler = createApp(ctx);
  const server = createServer((req, res) => void handler(req, res));
  return new Promise<typeof server>((resolve) => server.listen(ctx.config.port, ctx.config.host, () => resolve(server)));
}
