import { expect, launch, test } from "./harness";

test("preset applies and persists across navigation, reload and browser restart, without leaking to other domains", async ({ ext, helpers }) => {
  const site = await helpers.openSite("/article.html");
  const panel = await helpers.openPanel(site);

  await panel.getByRole("button", { name: /Dark mode/ }).click();
  await expect(panel.getByText("Dark mode applied.")).toBeVisible();
  await expect.poll(() => helpers.computed(site, "html", "filter")).toContain("invert");

  // Navigate to another page on the same site.
  await site.click("#to-page2");
  await site.waitForURL(/page2/);
  await expect.poll(() => helpers.computed(site, "html", "filter")).toContain("invert");

  // Refresh.
  await site.reload();
  await expect.poll(() => helpers.computed(site, "html", "filter")).toContain("invert");

  // Another domain must be unaffected (127.0.0.1 is also an approved site in the E2E build).
  const other = await helpers.openSite("/article.html", "127.0.0.1");
  await other.waitForLoadState("domcontentloaded");
  expect(await helpers.styleOf(other)).toBe("");
  expect(await helpers.computed(other, "html", "filter")).toBe("none");

  // Close and reopen the browser with the same profile.
  await ext.context.close();
  const again = await launch(ext.userDataDir);
  try {
    const page = await again.context.newPage();
    await page.goto(helpers.url("/article.html"));
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).filter)).toContain("invert");
  } finally {
    await again.context.close();
  }
});
