import { expect, test, type Page } from "@playwright/test";

test("About opens without leaving the workspace", async ({ page }) => {
  await page.goto("/demo");
  const profile = page.locator(".sidebar .profile");
  const sidebarVisible = await profile.isVisible();
  const dialog = page.getByRole("dialog");
  if (sidebarVisible) {
    await profile.click();
  } else {
    await page.getByRole("button", { name: "Open navigation" }).click();
    await dialog.getByRole("button", { name: "Workspace account" }).click();
  }
  await dialog.getByRole("button", { name: "About MetaNotes" }).click();
  await expect(dialog).toHaveAccessibleName("About MetaNotes");
  await expect(page).toHaveURL(/\/demo$/);
  await dialog.getByRole("button", { name: "Back to workspace" }).click();
  await expect(dialog).toHaveCount(0);
  if (sidebarVisible) {
    await page.locator(".sidebar").getByRole("button", { name: "About MetaNotes" }).click();
    await expect(dialog).toHaveAccessibleName("About MetaNotes");
    await expect(page).toHaveURL(/\/demo$/);
  }
});

test("the 3D loading mark honors reduced-motion preferences", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.goto("/demo");
    const status = page
      .getByRole("status")
      .filter({ hasText: "Opening the demo" });
    await expect(status).toBeVisible();
    const stack = status.locator('[class*="stack"]');
    await expect(stack).toHaveCSS("transform-style", "preserve-3d");
    await expect(stack).toHaveCSS("animation-name", "none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(stack).not.toHaveCSS("animation-name", "none");
  } finally {
    await context.close();
  }
});

async function navigation(page: Page, name: string) {
  const target = page
    .locator(".sidebar")
    .getByRole("button", { name, exact: true });
  if (await target.isVisible()) {
    await target.click();
    return;
  }
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name, exact: true })
    .click();
}
test("task, activity, note, milestone and calendar survive a reload", async ({
  page,
}) => {
  await page.goto("/demo");
  await expect(page.locator(".workspace")).toBeVisible();
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Plan the workspace launch");
  await dialog.getByLabel("Minutes").fill("40");
  await dialog.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("checkbox", { name: "Plan the workspace launch" })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Plan the workspace launch" }),
  ).toBeChecked();
  await page
    .getByRole("button", { name: "Log activity", exact: true })
    .first()
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Shipped the first workspace draft");
  await dialog.getByLabel("Minutes").fill("40");
  await dialog.getByRole("button", { name: "Save activity" }).click();
  await expect(
    page.getByRole("button", { name: /Shipped the first workspace draft/ }),
  ).toBeVisible();
  await navigation(page, "Calendar");
  await expect(
    page.getByRole("heading", { name: "Calendar", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator(".calendar-detail")
      .getByRole("button", { name: "Shipped the first workspace draft" }),
  ).toBeVisible();
  await navigation(page, "Notes");
  await page.getByRole("button", { name: "New note", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Launch notes");
  await dialog.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByLabel("Note title")).toHaveValue("Launch notes");
  await page.locator(".tiptap").fill("Edited in the rich-text editor.");
  await expect(
    page.locator(".note-editor").getByText("Saved", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator(".tiptap")).toContainText(
    "Edited in the rich-text editor.",
  );
  await navigation(page, "Roadmaps");
  await page
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await expect(
    page.getByRole("progressbar", { name: "Roadmap completion" }),
  ).toHaveAttribute("aria-valuenow", "50");
  await navigation(page, "Insights");
  await expect(
    page.getByRole("heading", { name: "Insights", exact: true }),
  ).toBeVisible();
  await page.reload();
  await navigation(page, "Today");
  await expect(
    page.getByRole("checkbox", { name: "Plan the workspace launch" }),
  ).toBeChecked();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
});
test("quick create, search and theme use real controls", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.locator(".greeting")).toBeVisible();
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox", {
    name: "Search or run a command",
  });
  await expect(search).toBeFocused();
  await search.fill("Design system notes");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Note title")).toHaveValue(
    "Design system notes",
  );
});
test("focus sessions can pause and resume after a reload", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Start focus", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Minutes").fill("2");
  await dialog.getByRole("button", { name: "Start timer" }).click();
  const beforeScroll = await page.evaluate(() => window.scrollY);
  await page.mouse.move(5, 5);
  await page.mouse.wheel(0, 550);
  await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
  await dialog.getByRole("button", { name: "Pause" }).click();
  expect(await page.evaluate(() => window.scrollY)).toBe(beforeScroll);
  const paused = await dialog.locator(".timer-digits").innerText();
  await page.reload();
  await page.getByRole("button", { name: "Start focus", exact: true }).click();
  dialog = page.getByRole("dialog");
  await expect(dialog.locator(".timer-digits")).toHaveText(paused);
  await dialog.getByRole("button", { name: "Resume" }).click();
  await expect(dialog.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("Today resumes the next learning milestone with a direct video", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Continue learning: React essentials" }).click();
  const video = page.getByRole("link", { name: /Learn React with practice projects/ });
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute("href", "https://www.youtube.com/watch?v=x4rFhThSX04");
  await expect(video.locator("img")).toHaveAttribute("src", /x4rFhThSX04/);
});
