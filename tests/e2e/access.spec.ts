import { expect, test } from "./harness";

test("sites without granted access are untouched and hidden from the extension", async ({ helpers }) => {
  // Preferences exist for this host, but the user never granted access to it.
  await helpers.setStorage({
    "site:127.0.0.2": { key: "127.0.0.2", paused: false, redo: [], updatedAt: 1, transformations: [{ id: "x", source: "preset", mode: "custom", title: "x", prompt: "", summary: "", scope: { kind: "domain" }, css: "body{outline:5px solid red}", variables: [], htmlFilters: [], operations: [], classMappings: [], features: [], enabled: true, createdAt: 1, updatedAt: 1 }] },
  });
  const site = await helpers.openSite("/article.html", "127.0.0.2");
  await site.waitForLoadState("load");
  expect(await helpers.styleOf(site)).toBe("");

  // Without site access or an activeTab grant (given when the user clicks the toolbar icon,
  // which automation can't do), Chrome hides the tab's URL from the extension entirely.
  const panel = await helpers.openPanel(site);
  await expect(panel.getByText("Click the StyleLayer icon to use it here")).toBeVisible();
  expect(await helpers.ext.sw.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts())[0]?.matches)).not.toContain("http://127.0.0.2/*");
});

test("browser pages are reported as unsupported", async ({ helpers }) => {
  const page = await helpers.ext.context.newPage();
  await page.goto("about:blank");
  const tabId = await helpers.ext.sw.evaluate(async () => (await chrome.tabs.query({})).find((t) => t.url === "about:blank")?.id);
  const panel = await helpers.ext.context.newPage();
  await panel.goto(`chrome-extension://${helpers.ext.id}/sidepanel.html?tabId=${tabId}`);
  await expect(panel.getByText("This page can't be personalised")).toBeVisible();
});
