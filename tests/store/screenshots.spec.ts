// Generates Chrome Web Store screenshots (1280×800) of the real extension on a demo page.
// Run: npm run store:screenshots   Output: store/screenshots/
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test, type Helpers } from "../e2e/harness";

const OUT = resolve(import.meta.dirname, "../../store/screenshots");
mkdirSync(OUT, { recursive: true });

async function compose(helpers: Helpers, site: Page, panel: Page, name: string, caption: string) {
  // Background tabs pause CSS transitions, so bring each page forward before capturing it.
  await panel.bringToFront();
  await panel.waitForTimeout(300);
  const right = (await panel.screenshot()).toString("base64");
  await site.bringToFront();
  await site.waitForTimeout(300);
  const left = (await site.screenshot()).toString("base64");
  const page = await helpers.ext.context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.setContent(`<style>
    body{margin:0;width:1280px;height:800px;display:flex;font-family:system-ui,sans-serif;background:#1c1b19}
    .site{width:880px;height:800px;position:relative}
    .site img{display:block}
    .cap{position:absolute;left:20px;bottom:20px;background:#1c1b19;color:#fff;font:600 15px/1 system-ui,sans-serif;padding:10px 14px;border-radius:8px;box-shadow:0 4px 14px rgba(0,0,0,.25)}
    .panel{width:400px;height:800px;border-left:1px solid #000}
  </style>
  <div class="site"><img src="data:image/png;base64,${left}"><div class="cap">${caption}</div></div>
  <div class="panel"><img src="data:image/png;base64,${right}"></div>`);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.close();
}

async function fresh(helpers: Helpers) {
  await helpers.ext.sw.evaluate(async () => {
    const all = await chrome.storage.local.get(null);
    await chrome.storage.local.remove(Object.keys(all).filter((k) => k.startsWith("site:") || k.startsWith("history:")));
  });
  const site = await helpers.openSite("/demo.html");
  await site.setViewportSize({ width: 880, height: 800 });
  const panel = await helpers.openPanel(site);
  await panel.setViewportSize({ width: 400, height: 800 });
  return { site, panel };
}

test("store screenshots", async ({ helpers }) => {
  test.setTimeout(120_000);

  // 1. The panel next to an unchanged page.
  let { site, panel } = await fresh(helpers);
  await expect(panel.getByRole("button", { name: /Dark mode/ })).toBeVisible();
  await compose(helpers, site, panel, "01-restyle-any-site", "Restyle any website, your way");

  // 2. Dark mode.
  await panel.getByRole("button", { name: /Dark mode/ }).click();
  await expect(panel.getByText("Dark mode applied.")).toBeVisible();
  await compose(helpers, site, panel, "02-dark-mode", "One-click dark mode, remembered per site");
  await site.close();
  await panel.close();

  // 3. Accessibility.
  ({ site, panel } = await fresh(helpers));
  await panel.getByRole("button", { name: /Accessibility/ }).click();
  for (const name of [/^Fix low contrast text/, /^Dyslexia-friendly/]) {
    await panel.locator("div").filter({ hasText: name }).first().getByRole("button", { name: "Turn on" }).click();
    await site.waitForTimeout(400);
  }
  await compose(helpers, site, panel, "03-accessibility", "Fix faint text, dyslexia-friendly spacing and more");
  await site.close();
  await panel.close();

  // 4. Focus mode.
  ({ site, panel } = await fresh(helpers));
  await panel.getByRole("button", { name: /Focus mode/ }).click();
  await panel.getByRole("button", { name: "Scan page" }).click();
  await expect(panel.getByRole("checkbox").first()).toBeVisible();
  const boxes = panel.getByRole("checkbox");
  for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
  await panel.getByRole("button", { name: /Hide \d+ selected/ }).click();
  await site.waitForTimeout(500);
  await compose(helpers, site, panel, "04-focus-mode", "Hide pop-ups, ads and banners you choose");
  await site.close();
  await panel.close();

  // 5. Larger typography + minimalist, then the Saved tab.
  ({ site, panel } = await fresh(helpers));
  await panel.getByRole("button", { name: /Larger typography/ }).click();
  await expect(panel.getByText(/applied/i).first()).toBeVisible();
  await panel.getByRole("button", { name: /Minimalist/ }).click();
  await site.waitForTimeout(400);
  await panel.getByRole("tab", { name: /Saved/ }).or(panel.getByRole("button", { name: /^Saved/ })).first().click();
  await compose(helpers, site, panel, "05-saved-per-site", "Changes stay put, and every one can be undone");
});

test("store promo tile (440×280)", async ({ helpers }) => {
  const { readFileSync } = await import("node:fs");
  const svg = readFileSync(resolve(import.meta.dirname, "../../icons/icon.svg"), "utf8");
  const page = await helpers.ext.context.newPage();
  await page.setViewportSize({ width: 440, height: 280 });
  await page.setContent(`<style>
    body{margin:0;width:440px;height:280px;background:#1c1b19;color:#fff;font-family:system-ui,"Segoe UI",sans-serif;display:flex;align-items:center;gap:22px;padding:0 36px;box-sizing:border-box}
    svg{width:96px;height:96px;flex:none}
    h1{font-size:34px;margin:0 0 8px;letter-spacing:-.02em}
    p{margin:0;font-size:16px;line-height:1.35;color:#d6d4cf}
  </style>${svg}<div><h1>StyleLayer</h1><p>Restyle any website your way. Dark mode, bigger text, accessibility fixes and less clutter.</p></div>`);
  await page.screenshot({ path: `${OUT}/promo-tile-440x280.png` });
});
