// Builds the E2E variant of the extension into dist-e2e/ (adds localhost host permissions
// and an open shadow root for the picker so Playwright can drive it). Never ship this build.
import { execSync } from "node:child_process";
const env = { ...process.env, STYLELAYER_E2E: "1" };
execSync("npx vite build", { stdio: "inherit", env });
execSync("npx vite build --config vite.content.config.ts", { stdio: "inherit", env });
