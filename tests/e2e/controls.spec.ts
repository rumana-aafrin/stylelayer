import { expect, test } from "./harness";

test("undo, redo, temporary disable and reset", async ({ helpers }) => {
  const site = await helpers.openSite();
  const panel = await helpers.openPanel(site);

  await panel.getByRole("button", { name: /Larger typography/ }).click();
  await panel.getByRole("button", { name: /Minimalist/ }).click();
  await expect.poll(() => helpers.styleOf(site)).toContain("--sl-scandi-bg");

  // Undo removes the most recent change only.
  await panel.getByRole("button", { name: "↶ Undo" }).last().click();
  await expect.poll(() => helpers.styleOf(site)).not.toContain("--sl-scandi-bg");
  expect(await helpers.styleOf(site)).toContain("--sl-type-scale");

  // Redo from the History view.
  await panel.getByRole("tab", { name: /History/ }).click();
  await panel.getByRole("button", { name: "↷ Redo" }).click();
  await expect.poll(() => helpers.styleOf(site)).toContain("--sl-scandi-bg");
  await expect(panel.getByText("Redid", { exact: false }).first()).toBeVisible();

  // Temporarily disable, then resume.
  await panel.getByRole("button", { name: "Disable temporarily" }).click();
  await expect.poll(() => helpers.styleOf(site)).toBe("");
  await panel.getByRole("button", { name: "Resume" }).click();
  await expect.poll(() => helpers.styleOf(site)).toContain("--sl-type-scale");

  // Reset (two-step confirm) restores the original site.
  await panel.getByRole("button", { name: "Reset website" }).click();
  await panel.getByRole("button", { name: "Confirm reset" }).click();
  await expect.poll(() => helpers.styleOf(site)).toBe("");
  expect(await helpers.storage("site:localhost")).toBeUndefined();
});

test("saved preferences can be edited, scoped to a page, toggled and deleted", async ({ helpers }) => {
  const site = await helpers.openSite("/article.html");
  const panel = await helpers.openPanel(site);
  await panel.getByRole("button", { name: /90s GeoCities/ }).click();
  await expect.poll(() => helpers.styleOf(site)).toContain("Comic Sans");

  await panel.getByRole("tab", { name: /Saved/ }).click();
  await panel.getByRole("button", { name: "Edit" }).click();
  await panel.getByRole("radio", { name: "This page" }).click();
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByText("This page (/article.html)")).toBeVisible();

  // Page-scoped: still on article, not on page two.
  await site.goto(helpers.url("/page2.html"));
  await expect.poll(() => helpers.styleOf(site)).toBe("");
  await site.goto(helpers.url("/article.html"));
  await expect.poll(() => helpers.styleOf(site)).toContain("Comic Sans");

  await panel.getByRole("switch").first().click();
  await expect.poll(() => helpers.styleOf(site)).toBe("");
  await panel.getByRole("button", { name: "Delete" }).click();
  await expect(panel.getByText(/No saved preferences/)).toBeVisible();
});
