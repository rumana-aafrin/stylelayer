/** Entry point: `npm run server`. */
import { existsSync } from "node:fs";
import { loadConfig } from "./config";
import { createContext, startServer } from "./app";
import { createProvider } from "./providers";

if (existsSync(".env")) process.loadEnvFile(".env");

const config = loadConfig();
const provider = createProvider(config);
const ctx = createContext(config, provider);

if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN && !process.env.ANTHROPIC_PROFILE) {
  console.warn("[stylelayer] No ANTHROPIC_API_KEY set. The SDK will try an `ant auth login` profile; AI requests fail if none exists.");
}
if (config.host !== "127.0.0.1" && config.host !== "localhost" && !config.backendToken) {
  console.warn("[stylelayer] Listening beyond localhost without BACKEND_TOKEN. Set one.");
}

await startServer(ctx);
console.log(`[stylelayer] backend on http://${config.host}:${config.port}  provider=${provider.name} model=${provider.model} effort=${config.effort}`);
console.log(`[stylelayer] design-system MCP: ${config.designSystemMcp ? `${config.designSystemMcp.name} (${new URL(config.designSystemMcp.url).host})` : "not configured"}`);
