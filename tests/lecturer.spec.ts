import { test, expect } from "@playwright/test";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

test.use({ channel: "chrome", contextOptions: { reducedMotion: "reduce" } });
test("Lecturer workspace and editing in an isolated database", async ({
  page,
  playwright,
}) => {
  test.setTimeout(120000);
  const port = "32176";
  const origin = "http://127.0.0.1:" + port;
  const env = {
    ...process.env,
    OPENLEARN_DATA_DIR: mkdtempSync(resolve(tmpdir(), "ol-lecturer-")),
    OPENLEARN_ORIGIN: origin,
  };
  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
    { env, windowsHide: true },
  );
  const admin = await playwright.request.newContext({
    baseURL: origin,
    extraHTTPHeaders: { Origin: origin },
  });
  const learner = await playwright.request.newContext({
    baseURL: origin,
    extraHTTPHeaders: { Origin: origin },
  });
  const password = randomUUID();
  try {
    await expect
      .poll(
        async () => {
          if (server.exitCode !== null)
            throw Error("Test server did not start");
          return fetch(origin)
            .then((r) => r.ok)
            .catch(() => false);
        },
        { timeout: 25000 },
      )
      .toBe(true);
    const email = "lecturer@example.org";
    const staff = "operator@example.org";
    expect(
      spawnSync(process.execPath, ["scripts/admin.mjs", staff], {
        env,
        input: password,
        windowsHide: true,
      }).status,
    ).toBe(0);
    const post = async (action: string, data: object, client = admin) => {
      const response = await client.post("/api/" + action, { data });
      expect(response.status()).toBe(200);
      return response.json();
    };
    await post("login", { email: staff, password, role: "Admin" });
    const { accountId } = await post(
      "register",
      { email, password, role: "Lecturer", name: "Anjali Fernando" },
      learner,
    );
    await post("approve", { email, accountId });
    await page.goto(origin + "/sign-in?role=lecturer");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("No assigned courses yet")).toBeVisible();
    const slugs = [
      "generative-ai-fundamentals",
      "data-analysis-with-python",
      "digital-marketing-foundations",
    ];
    for (const slug of slugs) await post("assign", { email, accountId, slug });
    for (let i = 0; i < 3; i++) {
      await post(
        "register",
        {
          email: "learner" + i + "@example.org",
          password: randomUUID(),
          name: "Sample Student",
          role: "Student",
        },
        learner,
      );
      await post("enroll", { slug: slugs[0] }, learner);
      if (i !== 2) await post("enroll", { slug: slugs[2] }, learner);
      for (let index = 0; index <= i; index++)
        await post("complete", { slug: slugs[0], index }, learner);
    }
    await page.reload();
    await expect(page.getByText("67%")).toBeVisible();
    await expect(page.getByText("3 enrolled · 1 completed")).toBeVisible();
    for (const width of [1440, 768, 375]) {
      await page.setViewportSize({ width, height: 960 });
      await page
        .locator("main img")
        .evaluateAll((imgs) =>
          Promise.all(imgs.map((img) => (img as HTMLImageElement).decode())),
        );
      await page.screenshot({
        path: "test-results/lecturer" + width + ".jpg",
        fullPage: true,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
    await page.getByRole("button", { name: "My courses" }).click();
    const search = page.getByRole("searchbox");
    await search.fill("nonexistent");
    await page.getByText("Clear search").click();
    await search.fill("generative");
    await page
      .getByRole("button", { name: "Edit Generative AI Fundamentals" })
      .click();
    const description = page.getByLabel("Public description");
    await description.fill("short");
    const save = page.getByRole("button", { name: "Save changes" });
    await expect(save).toBeDisabled();
    const text = "Learn to evaluate AI responses with practical assignments.";
    await description.fill(text);
    await save.click();
    await expect(page.getByRole("status")).toContainText("Description updated");
    await page.goto(origin + "/courses/" + slugs[0]);
    await expect(page.getByText(text)).toBeVisible();
    await page.goto(origin + "/dashboard/lecturer");
    await page.getByRole("link", { name: "Create course" }).click();
    await page.locator("#title").fill("Writing Effective AI Prompts");
    await page
      .locator("#description")
      .fill(
        "Write clear instructions, compare model responses and refine prompts for everyday research tasks.",
      );
    await page.locator("#category").selectOption("Artificial Intelligence");
    await page
      .locator("#requirements")
      .fill("A browser and access to a text generation tool");
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await click("Cover 2");
    await click("Save draft");
    await expect(page.getByText("Draft saved.")).toBeVisible();
    await page.reload();
    await expect(page.locator("#title")).toHaveValue(
      "Writing Effective AI Prompts",
    );
    for (const width of [1440, 768, 375]) {
      await page.setViewportSize({ width, height: 960 });
      await page
        .locator("main img")
        .evaluateAll((imgs) =>
          Promise.all(imgs.map((img) => (img as HTMLImageElement).decode())),
        );
      await page.screenshot({
        path: "test-results/builder" + width + ".jpg",
        fullPage: true,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
    await click("Continue");
    for (const title of ["Plan a prompt", "Evaluate a response"]) {
      await click("Add module");
      await page.getByLabel("Module title").fill(title);
      await page
        .locator("#outcome")
        .fill("Choose a specific goal for the task");
      await page
        .locator("#lesson")
        .fill("Choose a format, audience and purpose for your response.");
      await page
        .locator("#exercise")
        .fill("Write a prompt that asks for a table.");
    }
    await click("Move up");
    await click("Continue");
    await click("Publish course");
    await click("Publish");
    await expect(page.getByText("Course published.")).toBeVisible();
    const path = new URL(page.url()).pathname;
    const slug = path.split("/").pop();
    await page.goto(origin + "/courses/" + slug);
    await expect(
      page.getByRole("heading", { name: "Writing Effective AI Prompts" }),
    ).toBeVisible();
    await expect(page.locator("body")).not.toContainText(
      "Write a prompt that asks for a table.",
    );
    await post("enroll", { slug }, learner);
    const content = await post("content", { slug }, learner);
    expect(content.assignments[0]).toContain(
      "Write a prompt that asks for a table.",
    );
    await page.goto(origin + path);
    await expect(page.locator("#price")).toBeDisabled();
    await click("Archive course");
    await click("Archive");
    await expect(page.getByText("Course archived.")).toBeVisible();
    await page.goto(origin + "/dashboard/lecturer");
    await expect(page.getByText(/· Archived/)).toBeVisible();
  } finally {
    server.kill();
    await admin.dispose();
    await learner.dispose();
  }
});
