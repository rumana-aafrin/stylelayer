/**
 * HTTP client for the StyleLayer backend (server/). The backend holds the Anthropic
 * credentials and design-system MCP tokens; the extension knows only the backend
 * URL and an optional shared token. Every response is validated with Zod.
 */
import { z } from "zod";
import type { BackendStatus, UsageSummary } from "../lib/messages";
import {
  DesignSystemFetchResponseSchema,
  ErrorBodySchema,
  ReconstructionPlanSchema,
  TransformPlanSchema,
  type DesignSystemFetchResponse,
  type ReconstructRequest,
  type TransformRequest,
} from "../ai/schema";
import { getSettings } from "../storage/settings";

const TIMEOUT_MS = 180_000;

export class BackendError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, schema: z.ZodType<T>, init: RequestInit = {}): Promise<T> {
  const settings = await getSettings();
  const base = settings.backendUrl.replace(/\/+$/, "");
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  headers.set("X-StyleLayer-Client", "extension");
  if (settings.backendToken) headers.set("X-StyleLayer-Token", settings.backendToken);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, { ...init, headers, signal: controller.signal });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw new BackendError("The AI took too long to respond. Try a simpler request.", "timeout");
    throw new BackendError(`Can't reach the StyleLayer backend at ${base}. Start it with "npm run server" and check Settings.`, "unreachable");
  } finally {
    clearTimeout(timer);
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ErrorBodySchema.safeParse(json);
    const message = parsed.success ? parsed.data.error : `Backend error ${res.status}`;
    throw new BackendError(message, parsed.success && parsed.data.code ? parsed.data.code : `http_${res.status}`);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new BackendError("The backend returned data in an unexpected shape, so nothing was applied.", "invalid_response");
  }
  return parsed.data;
}

const UsageSchema = z.object({ inputTokens: z.number(), outputTokens: z.number(), model: z.string() });

export const backend = {
  status: () =>
    call<BackendStatus>(
      "/health",
      z.object({
        provider: z.string(),
        model: z.string(),
        designSystemMcp: z.object({ configured: z.boolean(), name: z.string().nullable() }),
        limits: z.object({ perMinute: z.number(), perDay: z.number() }),
      }),
    ),

  usage: () =>
    call<UsageSummary>(
      "/v1/usage",
      z.object({ day: z.string(), requests: z.number(), inputTokens: z.number(), outputTokens: z.number(), limitPerDay: z.number() }),
    ),

  transform: (body: TransformRequest) =>
    call("/v1/transform", z.object({ plan: TransformPlanSchema, usage: UsageSchema }), { method: "POST", body: JSON.stringify(body) }),

  reconstruct: (body: ReconstructRequest) =>
    call(
      "/v1/reconstruct",
      z.object({
        plan: ReconstructionPlanSchema,
        /** MCP mode: components the backend verified against the MCP tool results. */
        verifiedCatalogue: z.array(z.object({ name: z.string(), classes: z.array(z.string()) })).nullable(),
        usage: UsageSchema,
      }),
      { method: "POST", body: JSON.stringify(body) },
    ),

  fetchDesignSystem: (manifestUrl: string | undefined, stylesheetUrls: string[]): Promise<DesignSystemFetchResponse> =>
    call("/v1/design-system/fetch", DesignSystemFetchResponseSchema, {
      method: "POST",
      body: JSON.stringify({ manifestUrl: manifestUrl || undefined, stylesheetUrls }),
    }),

  testDesignSystemMcp: () =>
    call("/v1/design-system/test", z.object({ components: z.array(z.string()), source: z.string() }), { method: "POST", body: "{}" }),
};
