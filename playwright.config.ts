import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1, // one browser profile at a time; tests share fixture servers
  reporter: [["list"]],
  use: { trace: "retain-on-failure" },
});
