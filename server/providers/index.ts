import type { ServerConfig } from "../config";
import { ClaudeProvider } from "./claude";
import type { AIProvider } from "./types";

/** Provider registry. Add new adapters here (AI_PROVIDER=...). */
export function createProvider(config: ServerConfig, name = process.env.AI_PROVIDER ?? "anthropic"): AIProvider {
  switch (name) {
    case "anthropic":
      return new ClaudeProvider(config.model, config.effort);
    default:
      throw new Error(`Unknown AI_PROVIDER "${name}". Supported: anthropic.`);
  }
}
