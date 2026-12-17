import { test, expect } from "@playwright/test";
test.use({ channel: "chrome", contextOptions: { reducedMotion: "reduce" } });
for (const width of [1440, 768, 375])
  test("Landing " + width, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 960 });
    await page.goto(process.env.TEST_URL || "http://localhost:3100");
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "test-results/" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const cards = page.locator("#courses a:has(img)");
    await expect(cards).toHaveCount(8);
    await click("View All Courses");
    await expect(cards).toHaveCount(12);
    await page.locator("#categories").getByText("Business").click();
    await expect(cards).toHaveCount(2);
    await cards.first().click();
    await expect(
      page.getByRole("heading", { name: "Business Strategy Essentials" }),
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.locator("aside img").evaluate((img) => (img as HTMLImageElement).decode());
    await page.screenshot({ path: "test-results/course-" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await click("Expand all");
    await expect(page.getByText(/Practice assignment/)).toHaveCount(3);
    await click("Collapse all");
    await click("Enroll now");
    await expect(page.getByText("Enrollment preview")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Courses", exact: true }).click();
    await page.locator("#courses").getByText("All", { exact: true }).click();
    if (width < 640) await click("Toggle navigation");
    const input = page.getByRole("textbox", { name: "Search courses" });
    await input.fill("zzzz");
    await expect(page.getByText("No courses found")).toBeAttached();
    await input.fill("figma");
    await input.press("Enter");
    await expect(cards).toHaveCount(1);
    await click("Get Started");
    await page.getByLabel("Lecturer", { exact: true }).check();
    await click("Close");
    if (width < 640) await click("Toggle navigation");
    await click("Sign In");
    await expect(page.getByRole("dialog")).toBeVisible();
    await click("Close");
    if (width < 1280) await click("Toggle navigation");
    await page.getByRole("navigation").getByText("Become a Lecturer").click();
    await click("Become a Lecturer");
    await expect(page.getByLabel("Lecturer", { exact: true })).toBeChecked();
  });

