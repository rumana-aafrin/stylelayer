/**
 * AI provider abstraction. The transformation engine only depends on this
 * interface; adding a provider means adding an adapter, not touching routes.
 */
import type { z } from "zod";

export interface McpServerConfig {
  url: string;
  token: string | null;
  name: string;
}

export interface StructuredRequest<T> {
  /** Stable, cacheable instructions. */
  system: string;
  /** Per-request input. */
  prompt: string;
  schema: z.ZodType<T>;
  /** Give the model read access to an MCP server's tools (design-system lookup). */
  mcp?: McpServerConfig;
  maxTokens?: number;
}

export interface UsageRecord {
  inputTokens: number;
  outputTokens: number;
  model: string;
}

export interface StructuredResult<T> {
  data: T;
  usage: UsageRecord;
  /** Raw text of every MCP tool result the model received (used to verify claims). */
  toolResultsText: string[];
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  generate<T>(request: StructuredRequest<T>): Promise<StructuredResult<T>>;
}

/** Errors a provider raises, already mapped to an HTTP status and a user-facing message. */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}
