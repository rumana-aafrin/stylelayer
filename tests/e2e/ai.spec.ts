import { ProviderError } from "../../server/providers/types";
import { expect, plan, test } from "./harness";

test("AI transform: applied, sanitised, and essential content protected", async ({ helpers, servers }) => {
  servers.provider.respond = () =>
    plan({
      summary: "Blue palette with a quieter sidebar",
      tokens: [{ name: "accent", value: "#1d4ed8", purpose: "links" }],
      css: "a { color: var(--sl-accent) !important; } body { background: url(https://evil.test/track.gif) !important; }",
      operations: [
        { op: "hide", selector: "main", reason: "AI over-reach" },
        { op: "dim", selector: "aside.sidebar", reason: "quieter" },
      ],
    });
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);
  await panel.getByRole("textbox", { name: /Describe your ideal browsing experience/ }).fill("Change the colour palette to blue");
  await panel.getByRole("button", { name: "Apply changes" }).click();

  await expect(panel.getByText("Transformation successful")).toBeVisible();
  await expect.poll(() => helpers.computed(site, "nav a", "color")).toBe("rgb(29, 78, 216)");
  const css = await helpers.styleOf(site);
  expect(css).not.toContain("evil.test");
  expect(await helpers.computed(site, "main", "display")).not.toBe("none"); // guard blocked it
  expect(await helpers.computed(site, "aside.sidebar", "opacity")).toBe("0.35");
  await panel.getByText(/note\(s\)/).click();
  await expect(panel.getByText(/Protected main/)).toBeVisible();

  // What was sent: no form values, no query string.
  const sent = servers.provider.calls.at(-1)!.prompt;
  expect(sent).toContain("Change the colour palette to blue");
  expect(sent).not.toContain("secret-value-123");
  expect(sent).not.toContain("sales@example.com");
});

test("invalid AI output fails clearly and changes nothing", async ({ helpers, servers }) => {
  servers.provider.respond = () => ({ summary: 42, css: null, operations: "rm -rf" });
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);
  await panel.getByRole("textbox", { name: /Describe/ }).fill("Make it pink");
  await panel.getByRole("button", { name: "Apply changes" }).click();
  await expect(panel.getByText("Transformation failed")).toBeVisible();
  expect(await helpers.styleOf(site)).toBe("");
  expect(await helpers.storage("site:localhost")).toBeUndefined();
});

test("rate limits and refusals are reported", async ({ helpers, servers }) => {
  servers.provider.respond = () => new ProviderError("Claude is rate limiting requests. Wait a minute and try again.", 429, "rate_limited");
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);
  await panel.getByRole("textbox", { name: /Describe/ }).fill("Make it pink");
  await panel.getByRole("button", { name: "Apply changes" }).click();
  await expect(panel.getByText(/rate limiting/)).toBeVisible();
});

test("no changes detected when the AI has nothing to apply", async ({ helpers, servers }) => {
  servers.provider.respond = () => plan({ unsupported: ["Changing the article text isn't possible with styling"] });
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);
  await panel.getByRole("textbox", { name: /Describe/ }).fill("Rewrite the headline");
  await panel.getByRole("button", { name: "Apply changes" }).click();
  await expect(panel.getByText("No changes detected")).toBeVisible();
  await expect(panel.getByText(/article text isn't possible/)).toBeVisible();
});

test("unreachable backend fails gracefully", async ({ helpers }) => {
  await helpers.ext.sw.evaluate(async () => {
    const { settings } = await chrome.storage.local.get("settings");
    await chrome.storage.local.set({ settings: { ...settings, backendUrl: "http://127.0.0.1:9" } });
  });
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);
  await panel.getByRole("textbox", { name: /Describe/ }).fill("Make it pink");
  await panel.getByRole("button", { name: "Apply changes" }).click();
  await expect(panel.getByText(/Can't reach the StyleLayer backend/)).toBeVisible();
});

test("consent is required before any page data is sent", async ({ helpers, servers }) => {
  await helpers.ext.sw.evaluate(async () => {
    const { settings } = await chrome.storage.local.get("settings");
    await chrome.storage.local.set({ settings: { ...settings, aiConsent: false } });
  });
  servers.provider.respond = () => plan({ css: "h1 { letter-spacing: 3px !important; }" });
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);
  await panel.getByRole("textbox", { name: /Describe/ }).fill("Space out headings");
  await panel.getByRole("button", { name: "Apply changes" }).click();
  await expect(panel.getByRole("dialog", { name: /Allow StyleLayer to use AI/ })).toBeVisible();
  expect(servers.provider.calls).toHaveLength(0);

  await panel.getByText("Show exactly what would be sent").click();
  await expect(panel.locator("pre")).toContainText("Fixture headline");
  await expect(panel.locator("pre")).not.toContainText("secret-value-123");

  await panel.getByRole("button", { name: "Allow and continue" }).click();
  await expect.poll(() => helpers.computed(site, "h1", "letter-spacing")).toBe("3px");
});

test("design-system reconstruction applies only real components and supports theme switching", async ({ helpers, servers }) => {
  await helpers.ext.sw.evaluate(async (manifestUrl) => {
    const { settings } = await chrome.storage.local.get("settings");
    await chrome.storage.local.set({ settings: { ...settings, designSystem: { source: "manifest", manifestUrl, stylesheetUrls: [] } } });
  }, helpers.url("/design-system.json"));
  servers.provider.respond = () => ({
    summary: "Mapped CTA and cards",
    theme: "light",
    mappings: [
      { selector: "button.cta", component: "Button", variant: "primary", classes: ["ds-button", "ds-button--primary"], confidence: 0.92, rationale: "primary CTA" },
      { selector: ".card", component: "Card", variant: null, classes: ["ds-card", "ds-invented"], confidence: 0.8, rationale: "cards" },
      { selector: "header.site-header", component: "MegaHeader", variant: null, classes: ["ds-header"], confidence: 0.9, rationale: "fabricated" },
      { selector: "footer.site-footer", component: "Card", variant: null, classes: ["ds-card"], confidence: 0.3, rationale: "unsure" },
    ],
    unmapped: [],
    css: "",
    risks: [],
    catalogue: [],
  });
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);
  await panel.getByRole("button", { name: /Design system/ }).click();
  await panel.getByRole("button", { name: "Rebuild with design system" }).click();
  await expect(panel.getByText("Transformation successful")).toBeVisible();

  await expect.poll(() => site.locator("#cta").getAttribute("class")).toContain("ds-button--primary");
  expect(await site.locator(".card.ds-card").count()).toBe(3);
  expect(await site.locator(".ds-invented, .ds-header").count()).toBe(0);
  expect(await site.locator("footer.ds-card").count()).toBe(0); // low confidence → original kept
  expect(await helpers.computed(site, "#cta", "background-color")).toBe("rgb(10, 125, 79)");
  await expect(panel.getByText(/kept their original design/)).toBeVisible();

  await panel.getByRole("combobox").last().selectOption("dark");
  await expect.poll(() => helpers.computed(site, "#cta", "background-color")).toBe("rgb(94, 224, 166)");

  // Reset removes the added classes.
  await panel.getByRole("button", { name: "Reset website" }).click();
  await panel.getByRole("button", { name: "Confirm reset" }).click();
  await expect.poll(() => site.locator(".ds-button, .ds-card").count()).toBe(0);
  expect(await site.locator("#cta").getAttribute("class")).toBe("cta");
});
