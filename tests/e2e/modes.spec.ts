import { expect, test } from "./harness";

test("focus mode detects distractions and hides only what the user approves", async ({ helpers }) => {
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);
  await panel.getByRole("button", { name: /Focus mode/ }).click();
  await panel.getByRole("button", { name: "Scan page" }).click();

  const list = panel.getByRole("checkbox");
  await expect(list.first()).toBeVisible();
  const labels = await panel.locator("li").allInnerTexts();
  expect(labels.join("\n")).toMatch(/newsletter|Overlay|popup/i);
  expect(labels.join("\n")).not.toMatch(/Fixture headline/); // essential content is never proposed

  await panel.getByRole("button", { name: /Hide \d+ selected/ }).click();
  await expect.poll(() => helpers.computed(site, "#popup", "display")).toBe("none");
  // Essential content and the form stay.
  expect(await helpers.computed(site, "h1", "display")).not.toBe("none");
  expect(await helpers.computed(site, "#search", "display")).not.toBe("none");
});

test("element picker: select, preview, undo, save rule", async ({ helpers }) => {
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);
  await panel.getByRole("button", { name: /Select elements on the page/ }).click();
  await site.bringToFront();

  await expect(site.locator("#stylelayer-picker-host")).toBeAttached();
  const menu = site.locator("#stylelayer-picker-host").getByRole("dialog", { name: "StyleLayer element actions" });

  // Clicking a page link while picking selects it instead of navigating.
  const before = site.url();
  await site.locator("#to-page2").dispatchEvent("click");
  await expect(menu).toBeVisible();
  expect(site.url()).toBe(before);
  await site.keyboard.press("Escape");
  await expect(menu).not.toBeVisible();

  // (The fixture's newsletter overlay covers the banner, so the click is dispatched on the element.)
  await site.locator("#promo").dispatchEvent("click");
  await expect(menu).toBeVisible();

  await menu.getByRole("button", { name: "Hide" }).click();
  await expect.poll(() => helpers.computed(site, "#promo", "display")).toBe("none");
  await menu.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => helpers.computed(site, "#promo", "display")).not.toBe("none");

  await menu.getByRole("button", { name: "Hide" }).click();
  await menu.getByRole("button", { name: "Save rule" }).click();
  await expect(menu.getByText(/Saved/)).toBeVisible();
  await site.keyboard.press("Escape");
  await site.keyboard.press("Escape");
  await expect(site.locator("#stylelayer-picker-host")).not.toBeAttached();
  expect(site.url()).toBe(before);

  // The saved rule persists after reload.
  await site.reload();
  await expect.poll(() => helpers.computed(site, "#promo", "display")).toBe("none");
  const profile = await helpers.storage<{ transformations: { source: string }[] }>("site:localhost");
  expect(profile.transformations[0]?.source).toBe("manual");
});

test("accessibility: contrast fix covers dynamically loaded content; CVD filter composes", async ({ helpers }) => {
  const site = await helpers.openSite("/spa.html");
  const panel = await helpers.openPanel(site);
  await panel.getByRole("button", { name: /Accessibility/ }).click();

  const card = panel.locator("div").filter({ hasText: /^Fix low contrast text/ }).first();
  await card.getByRole("button", { name: "Turn on" }).click();

  await site.click("#add");
  await expect.poll(() => site.locator("#dynamic-0").getAttribute("data-sl-contrast")).toBe("dark");
  expect(await helpers.computed(site, "#dynamic-0", "color")).toBe("rgb(17, 17, 17)");

  await panel.getByRole("combobox", { name: "Colour vision type" }).selectOption("deuteranopia");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect.poll(() => helpers.computed(site, "html", "filter")).toContain("sl-cvd-deuteranopia");
  expect(await site.locator("#sl-cvd-deuteranopia").count()).toBe(1);
});

test("SPA route changes apply page-scoped preferences", async ({ helpers }) => {
  const site = await helpers.openSite("/spa.html");
  await helpers.setStorage({
    "site:localhost": {
      key: "localhost",
      paused: false,
      redo: [],
      updatedAt: 1,
      transformations: [
        { id: "p1", source: "preset", mode: "custom", title: "settings page", prompt: "", summary: "", scope: { kind: "page", path: "/spa/settings" }, css: "h1 { color: rgb(1, 2, 3) !important; }", variables: [], htmlFilters: [], operations: [], classMappings: [], features: [], enabled: true, createdAt: 1, updatedAt: 1 },
      ],
    },
  });
  await expect.poll(() => helpers.computed(site, "h1", "color")).not.toBe("rgb(1, 2, 3)");
  await site.click("#to-settings");
  await expect.poll(() => helpers.computed(site, "h1", "color")).toBe("rgb(1, 2, 3)");
  await site.goBack();
  await expect.poll(() => helpers.computed(site, "h1", "color")).not.toBe("rgb(1, 2, 3)");
});

test("performance: rendering and contrast audit on a 3,000-element page stay fast", async ({ helpers }) => {
  const site = await helpers.openSite("/big.html");
  const panel = await helpers.openPanel(site);
  await panel.getByRole("button", { name: /Accessibility/ }).click();
  await panel.locator("div").filter({ hasText: /^Fix low contrast text/ }).first().getByRole("button", { name: "Turn on" }).click();
  await expect.poll(() => site.locator("[data-sl-contrast]").count(), { timeout: 15_000 }).toBeGreaterThan(2000);

  const ms = await site.evaluate(async () => {
    const t = performance.now();
    document.getElementById("list")!.appendChild(Object.assign(document.createElement("div"), { className: "item", textContent: "x" }));
    await new Promise((r) => setTimeout(r, 0));
    return performance.now() - t;
  });
  expect(ms).toBeLessThan(200); // mutations don't trigger synchronous re-audits (debounced)
});
