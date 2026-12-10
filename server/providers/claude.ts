/**
 * Anthropic Claude adapter.
 *
 * - Structured outputs (output_config.format via betaZodOutputFormat) so the
 *   response is schema-constrained JSON, parsed and validated by the SDK.
 * - Server-side refusal fallbacks ("default") per Anthropic guidance for Opus 5.5.
 * - Optional MCP connector so Claude can read a design system's MCP server.
 * - Credentials come from the environment (ANTHROPIC_API_KEY or an `ant auth login`
 *   profile); they never leave this process.
 */
import Anthropic, { CredentialsError } from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ProviderError, type AIProvider, type StructuredRequest, type StructuredResult } from "./types";

const FALLBACK_BETA = "server-side-fallback-2026-07-01";
const MCP_BETA = "mcp-client-2025-11-20";

export class ClaudeProvider implements AIProvider {
  readonly name = "anthropic";
  private client: Anthropic;

  constructor(
    readonly model: string,
    private effort: "low" | "medium" | "high" | "xhigh" | "max",
    client?: Anthropic,
  ) {
    this.client = client ?? new Anthropic();
  }

  async generate<T>(req: StructuredRequest<T>): Promise<StructuredResult<T>> {
    let response;
    try {
      response = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: req.maxTokens ?? 16000,
        system: [{ type: "text", text: req.system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: req.prompt }],
        output_config: { effort: this.effort, format: betaZodOutputFormat(req.schema) },
        betas: req.mcp ? [FALLBACK_BETA, MCP_BETA] : [FALLBACK_BETA],
        fallbacks: "default",
        ...(req.mcp
          ? {
              mcp_servers: [{ type: "url" as const, url: req.mcp.url, name: req.mcp.name, ...(req.mcp.token ? { authorization_token: req.mcp.token } : {}) }],
              tools: [{ type: "mcp_toolset" as const, mcp_server_name: req.mcp.name }],
            }
          : {}),
      });
    } catch (err) {
      throw mapError(err);
    }

    if (response.stop_reason === "refusal") {
      throw new ProviderError("Claude declined this request. Try rephrasing it.", 422, "refused");
    }
    if (response.stop_reason === "max_tokens") {
      throw new ProviderError("The AI response was too long and got cut off. Try a narrower request.", 502, "truncated");
    }
    const data = response.parsed_output;
    if (data === null || data === undefined) {
      throw new ProviderError("The AI returned output that didn't match the expected format, so nothing was applied.", 502, "invalid_output");
    }

    const toolResultsText: string[] = [];
    for (const block of response.content) {
      if (block.type === "mcp_tool_result") {
        const content = block.content;
        toolResultsText.push(typeof content === "string" ? content : content.map((c) => c.text).join("\n"));
      }
    }

    return {
      data: data as T,
      usage: { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens, model: response.model },
      toolResultsText,
    };
  }
}

function mapError(err: unknown): ProviderError {
  if (err instanceof Anthropic.RateLimitError) return new ProviderError("Claude is rate limiting requests. Wait a minute and try again.", 429, "rate_limited");
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return new ProviderError("The backend's Anthropic credentials are missing or invalid. Check ANTHROPIC_API_KEY (or run `ant auth login`).", 502, "auth");
  }
  if (err instanceof Anthropic.APIError && /credit balance is too low/i.test(err.message)) {
    return new ProviderError("Your Anthropic account has no API credits. Add credits in the Claude Console under Billing, then try again. Presets, accessibility, focus mode and the picker work without credits.", 402, "no_credits");
  }
  if (err instanceof Anthropic.BadRequestError) return new ProviderError(`Claude rejected the request: ${err.message}`, 502, "bad_request");
  if (err instanceof Anthropic.InternalServerError) return new ProviderError("Claude is temporarily unavailable. Try again shortly.", 503, "upstream");
  if (err instanceof Anthropic.APIConnectionError) return new ProviderError("The backend couldn't reach the Anthropic API.", 502, "connection");
  if (err instanceof Anthropic.APIError) return new ProviderError(`Claude API error ${err.status ?? ""}: ${err.message}`, 502, "upstream");
  // Checked before the generic SDK error below: a missing credential is also an AnthropicError
  // (CredentialsError: "Could not resolve authentication method…"), sent before any request.
  if (err instanceof CredentialsError) {
    return new ProviderError("No Anthropic credentials found. Set ANTHROPIC_API_KEY in the backend's .env (or run `ant auth login`).", 502, "auth");
  }
  if (err instanceof Anthropic.AnthropicError) {
    // The SDK's structured-output parser fails here when JSON doesn't match the schema.
    return new ProviderError("The AI returned output that didn't match the expected format, so nothing was applied.", 502, "invalid_output");
  }
  return new ProviderError(err instanceof Error ? err.message : "Unknown AI error", 500, "internal");
}
