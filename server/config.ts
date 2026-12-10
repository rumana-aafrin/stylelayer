/** Backend configuration, read once from the environment (.env is loaded by index.ts). */
const int = (v: string | undefined, d: number) => (v && /^\d+$/.test(v) ? Number(v) : d);

export interface ServerConfig {
  host: string;
  port: number;
  model: string;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
  backendToken: string | null;
  allowedExtensionIds: string[];
  /** Tests only: accept requests from any origin. */
  allowAnyOrigin: boolean;
  limits: { perMinute: number; perDay: number; maxBodyBytes: number };
  designSystemMcp: { url: string; token: string | null; name: string } | null;
  dataDir: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const effort = env.CLAUDE_EFFORT as ServerConfig["effort"] | undefined;
  return {
    host: env.HOST ?? "127.0.0.1",
    port: int(env.PORT, 8787),
    model: env.CLAUDE_MODEL ?? "claude-opus-5-5",
    effort: effort && ["low", "medium", "high", "xhigh", "max"].includes(effort) ? effort : "medium",
    backendToken: env.BACKEND_TOKEN?.trim() || null,
    allowedExtensionIds: (env.ALLOWED_EXTENSION_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    allowAnyOrigin: env.ALLOW_ANY_ORIGIN === "1",
    limits: {
      perMinute: int(env.RATE_LIMIT_PER_MINUTE, 12),
      perDay: int(env.DAILY_REQUEST_LIMIT, 300),
      maxBodyBytes: 256 * 1024,
    },
    designSystemMcp: env.DS_MCP_URL
      ? { url: env.DS_MCP_URL, token: env.DS_MCP_TOKEN?.trim() || null, name: env.DS_MCP_NAME?.trim() || "design-system" }
      : null,
    dataDir: env.DATA_DIR ?? "server/.data",
  };
}
