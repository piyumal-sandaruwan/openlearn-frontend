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
    await page.getByLabel("Detailed description").fill("Hands-on lessons");
    await page.getByLabel("Learning outcomes").fill("Learn prompt design");
    await page.getByLabel("Subcategory").fill("Prompting");
    await click("Save draft");
    await expect(page.locator("header").getByRole("status")).toContainText(
      "Saved",
    );
    await page.reload();
    await expect(page.locator("#title")).toHaveValue(
      "Writing Effective AI Prompts",
    );
    async function snapshot(name: string) {
      for (const width of [375, 768, 1440]) {
        await page.setViewportSize({ width, height: 960 });
        await page.screenshot({
          path: "test-results/" + name + width + ".jpg",
          fullPage: true,
        });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
      }
    }
    await snapshot("builder");
    await click("Continue");
    await click("Add module");
    await page.getByLabel("Module title").fill("First");
    await click("Duplicate");
    await click("Undo");
    await click("Redo");
    page.once("dialog", (d) => d.accept());
    await click("Delete");
    await page.getByRole("button", { name: "First", exact: true }).click();
    await click("Add content");
    await click("Rich Text Article");
    await page.getByLabel("Lesson title").fill("Planning");
    await page.getByLabel("Article", { exact: true }).fill("Private article");
    await click("Duplicate");
    await click("Move up");
    await click("Add module");
    await page.getByLabel("Module title").fill("Second");
    await page.getByText("Copy of Planning", { exact: true }).first().click();
    await page.getByLabel("Move to module").selectOption({ label: "Second" });
    await click("Duplicate");
    page.once("dialog", (d) => d.accept());
    await click("Delete");
    await click("Add content");
    await click("Quiz");
    await page.getByLabel("Lesson title").fill("Test yourself");
    await click("Add question");
    await page.getByLabel("Question text").fill("Select one");
    await page.getByLabel("Option 1").fill("A");
    await page.getByLabel("Option 2").fill("B");
    await page.getByLabel("Correct 1").check();
    await snapshot("curriculum");
    await page
      .getByLabel("Drag Second")
      .dragTo(page.getByLabel("Drag First"), { steps: 12 });
    await expect(
      page.locator("button[aria-label^='Drag ']").first(),
    ).toHaveAttribute("aria-label", "Drag Second");
    await click("Media library & import");
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "bad.exe",
        mimeType: "application/octet-stream",
        buffer: Buffer.from("unsupported"),
      });
    await expect(
      page.getByText("Unsupported type, name or size"),
    ).toBeVisible();
    await click("Exclude");
    await page.locator("input[webkitdirectory]").evaluate((input) => {
      const dt = new DataTransfer();
      function add(path: string, type: string, body: string) {
        const file = new File([body], path.split("/").pop()!, { type });
        Object.defineProperty(file, "webkitRelativePath", { value: path });
        dt.items.add(file);
      }
      for (const n of [10, 2])
        add(
          "Python/01 - Intro/" + n + " - Lesson " + n + ".mp4",
          "video/mp4",
          "\x00\x00\x00\x18ftypisom" + n,
        );
      add("Python/01 - Intro/Notes.pdf", "application/pdf", "%PDF-1.4");
      for (let i = 1; i <= 100; i++)
        add(
          "Python/02 - Readings/" + i + " - Reading " + i + ".txt",
          "text/plain",
          "Material " + i,
        );
      (input as HTMLInputElement).files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const importButton = page.getByRole("button", { name: "Import 103 files" });
    await expect(importButton).toBeEnabled({ timeout: 60000 });
    await expect(page.getByLabel("Import lesson title").first()).toHaveValue(
      "Lesson 2",
    );
    await importButton.click();
    await expect(page.getByText("Reading 100", { exact: true })).toBeAttached();
    await click("Preview as student");
    await expect(
      page.getByLabel("Choose lesson").locator("option"),
    ).toHaveCount(105);
    await click("Close");
    await expect(page.locator("header").getByRole("status")).toContainText(
      "Saved",
    );
    await page.reload();
    await click("Curriculum");
    await expect(page.getByText("Reading 100", { exact: true })).toBeAttached();
    await click("Review & submit");
    page.once("dialog", (d) => d.accept());
    await click("Submit for approval");
    await expect(
      page.getByText("Pending Review", { exact: false }).first(),
    ).toBeVisible();
    const path = new URL(page.url()).pathname;
    const slug = path.split("/").pop();
    const { items } = await post("review-queue", {});
    expect(items[0].draft.modules[2].lessons[0].resources).toHaveLength(1);
    await post("review-course", {
      slug,
      version: items[0].version,
      decision: "Published",
      feedback: "",
    });
    await page.goto(origin + "/courses/" + slug);
    await expect(
      page.getByRole("heading", { name: "Writing Effective AI Prompts" }),
    ).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Private article");
    await post("enroll", { slug }, learner);
    const context = await page.context().browser()!.newContext({
      storageState: await learner.storageState(),
    });
    const student = await context.newPage();
    await student.goto(origin + "/courses/" + slug);
    await student.getByRole("button", { name: "Expand all" }).click();
    await expect(student.locator("#curriculum ol button")).toHaveCount(105);
    await student.locator("#module-0 ol button").first().click();
    await expect(student.getByRole("dialog")).toContainText("Private article");
    await student.keyboard.press("Escape");
    await student.locator("#module-0 ol button").nth(1).click();
    await expect(student.getByRole("dialog")).toContainText("locked");
    await context.close();
    const content = await post("content", { slug }, learner);
    expect(JSON.stringify(content)).toContain("Private article");
    expect(JSON.stringify(content)).not.toContain("correct");
    await page.goto(origin + path);
    await click("Pricing");
    await expect(
      page.getByRole("button", { name: "Paid", exact: true }),
    ).toBeDisabled();
    page.once("dialog", (d) => d.accept());
    await click("Archive course");
    await expect(
      page.getByRole("button", { name: "Restore course" }),
    ).toBeVisible();
  } finally {
    server.kill();
    await admin.dispose();
    await learner.dispose();
  }
});
