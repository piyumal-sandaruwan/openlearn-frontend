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
    await page
      .locator("aside img")
      .evaluate((img) => (img as HTMLImageElement).decode());
    await page.screenshot({ path: "test-results/course-" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await click("Expand all");
    await expect(page.getByText(/Practice assignment/)).toHaveCount(3);
    await expect(page.locator("#curriculum ol button")).toHaveCount(28);
    await page.locator("#module-1 ol button").first().press("Enter");
    await expect(page.getByRole("dialog")).toContainText("List competitors");
    await page.keyboard.press("Escape");
    await click("Collapse all");
    await expect(page.getByText(/Paid access requires/)).toBeVisible();
    await page.getByRole("link", { name: "Courses", exact: true }).click();
    await page.locator("#courses").getByText("All", { exact: true }).click();
    if (width < 640) await click("Toggle navigation");
    const input = page.getByRole("textbox", { name: "Search courses" });
    await input.fill("zzzz");
    await expect(page.getByText("No courses found")).toBeAttached();
    await input.fill("figma");
    await input.press("Enter");
    await expect(cards).toHaveCount(1);
    const follow = (name: string) =>
      page.getByRole("link", { name, exact: true }).first().click();
    await follow("Get Started");
    await expect(
      page.getByRole("heading", { name: "Create your account" }),
    ).toBeVisible();
    const role = (name: string) => page.getByRole("radio", { name });
    await expect(role("Student")).toBeChecked();
    await role("Lecturer").click();
    await follow("Sign in");
    await expect(role("Lecturer")).toBeChecked();
    await page.goto(process.env.TEST_URL || "http://localhost:3100");
    if (width < 640) await click("Toggle navigation");
    await follow("Sign In");
    await expect(role("Student")).toBeChecked();
    const email = crypto.randomUUID() + "@example.org";
    const password = crypto.randomUUID();
    for (const mode of ["sign-in", "register"]) {
      const register = mode === "register";
      const submit = () => click(register ? "Create account" : "Sign in");
      await page.waitForLoadState("networkidle");
      await page.screenshot({
        path: "test-results/" + mode + width + ".jpg",
        fullPage: true,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await submit();
      await expect(
        page.getByText("Enter a valid email address."),
      ).toBeVisible();
      if (register) await page.locator("#fullName").fill("Test Student");
      await page.locator("#email").fill(email);
      await page.locator("#password").fill(password);
      await click("Show password");
      await expect(page.locator("#password")).toHaveAttribute("type", "text");
      await click("Hide password");
      if (register) {
        await submit();
        await expect(page.getByText("Passwords do not match.")).toBeVisible();
        await page.locator("#confirm").fill(password);
      }
      await submit();
      if (!register) {
        await expect(page.getByText(/Check your email/)).toBeVisible();
        await follow("Create an account");
      } else {
        await expect(page.getByText("Student dashboard")).toBeVisible();
        await click("Enroll free");
        await click("Start");
        await click("Mark complete");
        await expect(page.getByText(/Practice module 2/)).toBeVisible();
        await click("Close");
        await page.waitForLoadState("networkidle");
        await page.screenshot({
          path: "test-results/dashboard" + width + ".jpg",
          fullPage: true,
        });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await click("Sign out");
        await page.waitForURL("**/sign-in");
        await page.locator("#email").fill(email);
        await page.locator("#password").fill(password);
        await click("Sign in");
        await expect(page.getByText(/1 of 3 modules/)).toBeVisible();
        await click("Sign out");
        await page.waitForURL("**/sign-in");
      }
    }
    await follow(width < 1024 ? "Home" : "Back to home");
    if (width < 1280) await click("Toggle navigation");
    await page.getByRole("navigation").getByText("Become a Lecturer").click();
    await page.locator("#teach a").click();
    await expect(role("Lecturer")).toBeChecked();
    await page.locator("#fullName").fill("Lecturer Request");
    await page.locator("#email").fill(crypto.randomUUID() + "@example.org");
    await page.locator("#password").fill(password);
    await page.locator("#confirm").fill(password);
    await click("Create account");
    await expect(page.getByText("Lecturer request received")).toBeVisible();
    await expect(page.locator("code")).toHaveText(/^[a-f0-9-]{36}$/);
  });
