// Renders icons/icon.svg to the PNG sizes Chrome and the Web Store need (16, 32, 48, 128),
// using Playwright's Chromium. Run after changing the logo: npm run icons
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const dir = fileURLToPath(new URL("../icons/", import.meta.url));
const svg = await readFile(`${dir}icon.svg`, "utf8");
const browser = await chromium.launch({ channel: "chromium" });
const page = await browser.newPage();
for (const size of [16, 32, 48, 128]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.locator("svg").screenshot({ path: `${dir}icon-${size}.png`, omitBackground: true });
  console.log(`icons/icon-${size}.png`);
}
await browser.close();
