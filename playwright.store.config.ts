import { defineConfig } from "@playwright/test";

/** Generates Chrome Web Store screenshots. Not part of the test suite. */
export default defineConfig({
  testDir: "tests/store",
  timeout: 120_000,
  workers: 1,
  reporter: [["list"]],
});
