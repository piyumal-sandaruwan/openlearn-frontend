import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import Database from "libsql";
const dir = mkdtempSync(resolve(tmpdir(), "ol-test-"));
const port = "32179",
  origin = "http://127.0.0.1:" + port;
const external = "https://127.0.0.1:" + port;
const env = {
  ...process.env,
  OPENLEARN_DATA_DIR: dir,
  OPENLEARN_ORIGIN: external,
};
const password = randomBytes(24).toString("hex");
const paid = "business-strategy-essentials",
  free = "generative-ai-fundamentals";
let server, db, student, other, admin, owner, second;
const call = (route, data = {}, cookie = "", source = external) =>
  fetch(origin + "/api/" + route, {
    method: "POST",
    headers: { "content-type": "application/json", origin: source, cookie },
    body: JSON.stringify(data),
  });
async function send(status, ...args) {
  const r = await call(...args);
  assert.equal(
    r.status,
    status,
    args[0] + " returned " + r.status + " instead of " + status,
  );
  return r;
}
const account = (email, role = "Student") => ({
  email: email + "@example.org",
  password,
  role,
});
const recipient = (email) => ({
  email,
  accountId: db.prepare("SELECT id FROM users WHERE email=?").get(email).id,
});
const session = (r) => r.headers.get("set-cookie").split(";")[0];
before(async () => {
  server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
    { env, stdio: "inherit", windowsHide: true },
  );
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error("Test server unavailable");
    if (
      await fetch(origin)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((r) => setTimeout(r, 200));
  }
  db = new Database(resolve(dir, "openlearn.sqlite"), { fileMustExist: true });
  const result = spawnSync(
    process.execPath,
    ["scripts/admin.mjs", "operator@example.org"],
    { env, input: password, windowsHide: true },
  );
  assert.equal(result.status, 0);
  admin = session(await send(200, "login", account("operator", "Admin")));
});
after(() => {
  db?.close();
  server?.kill();
});
test("Anonymous and cross-origin requests are denied", async () => {
  for (const route of [
    "edit",
    "grant",
    "assign",
    "approve",
    "enroll",
    "content",
    "complete",
    "revoke",
    "logout",
  ])
    await send(401, route);
  await send(
    403,
    "login",
    account("operator", "Admin"),
    "",
    "https://invalid.example",
  );
  await send(403, "logout", {}, admin, "");
  await send(403, "demo", { role: "Lecturer" });
  assert.equal(
    (await fetch(origin + "/dashboard", { redirect: "manual" })).status,
    307,
  );
  assert.ok(
    !(await (await fetch(origin + "/courses/" + paid)).text()).includes(
      "Group interview notes",
    ),
  );
});
test("Strict registration, session rotation and password storage", async () => {
  await send(400, "register", { ...account("root", "Admin"), name: "Root" });
  await send(400, "register", {
    ...account("one"),
    name: "Test",
    password: "short",
  });
  await send(400, "register", { ...account("one"), name: "Test", paid: true });
  await send(400, "register", {
    ...account("one"),
    name: "Test",
    email: "bad",
  });
  await send(400, "login", { pad: "x".repeat(9000) });
  const response = await send(200, "register", {
    ...account("one"),
    name: "Test",
  });
  assert.match(response.headers.get("set-cookie"), /HttpOnly/i);
  assert.match(response.headers.get("set-cookie"), /SameSite=Lax/i);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.match(
    response.headers.get("set-cookie"),
    /^__Host-openlearn=.*; Secure/i,
  );
  const first = session(response);
  other = session(
    await send(200, "register", { ...account("two"), name: "Other" }),
  );
  const hashes = db
    .prepare("select hash from users")
    .all()
    .map((row) => row.hash);
  assert.equal(new Set(hashes).size, 3);
  assert.ok(
    hashes.every((h) => h.startsWith("scrypt-v1$") && !h.includes(password)),
  );
  assert.equal(
    db
      .prepare("select token from sessions where token=?")
      .get(first.split("=")[1]),
    undefined,
  );
  await send(401, "login", account("one", "Admin"));
  student = session(await send(200, "login", account("one")));
  assert.notEqual(student, first);
  await send(401, "enroll", { slug: free }, first);
  await send(401, "enroll", { slug: free }, student + "0");
});
test("Only approved owners edit, including after reassignment", async () => {
  for (const email of ["a", "b"]) {
    const user = account(email, "Lecturer");
    const res = await send(200, "register", { ...user, name: "Lecturer" });
    assert.equal(res.headers.get("set-cookie"), null);
    await send(403, "login", user);
    await send(403, "approve", recipient(user.email), student);
    await send(200, "approve", recipient(user.email), admin);
  }
  owner = session(await send(200, "login", account("a", "Lecturer")));
  second = session(await send(200, "login", account("b", "Lecturer")));
  const change = { slug: paid, description: "New description for this course" };
  for (const c of [admin, student, owner]) await send(403, "edit", change, c);
  const assign = { slug: paid, ...recipient(account("a").email) };
  await send(403, "assign", assign, owner);
  await send(200, "assign", assign, admin);
  await send(400, "edit", { ...change, price: 0 }, owner);
  await send(403, "edit", change, second);
  await send(200, "edit", change, owner);
  await send(409, "edit", { ...change, expected: "An older value" }, owner);
  await send(200, "edit", { ...change, expected: change.description }, owner);
  await send(400, "edit", { ...change, description: "x".repeat(601) }, owner);
  await send(403, "edit", change, owner, "https://invalid.example");
  assert.ok(
    (await (await fetch(origin + "/courses/" + paid)).text()).includes(
      change.description,
    ),
  );
  await send(
    200,
    "assign",
    { ...assign, ...recipient(account("b").email) },
    admin,
  );
  await send(403, "edit", change, owner);
});
test("Lecturer views require current ownership and exclude private student data", async () => {
  const page = (cookie) =>
    fetch(origin + "/dashboard/lecturer", {
      headers: { cookie },
      redirect: "manual",
    });
  for (const token of ["", student, admin])
    assert.equal((await page(token)).status, 307);
  const former = await page(owner);
  assert.equal(former.status, 200);
  assert.ok(!(await former.text()).includes(paid));
  const active = await page(second);
  assert.equal(active.status, 200);
  assert.match(active.headers.get("cache-control"), /no-store/);
  const body = await active.text();
  assert.ok(body.includes(paid));
  assert.ok(!body.includes("Group interview notes"));
  await send(403, "content", { slug: paid }, second);
  const grant = { slug: paid, ...recipient(account("one").email) };
  await send(200, "grant", grant, admin);
  const enrolled = await (await page(second)).text();
  assert.ok(
    !enrolled.includes(grant.email) && !enrolled.includes(grant.accountId),
  );
  await send(200, "revoke", grant, admin);
});
test("Entitlements, progress isolation and revocation", async () => {
  const purchase = { slug: paid, ...recipient(account("one").email) };
  for (const c of [owner, student, other])
    await send(403, "grant", purchase, c);
  await send(403, "enroll", { slug: paid }, student);
  await send(400, "enroll", { slug: paid, paid: true }, student);
  await send(403, "content", { slug: paid }, student);
  await send(403, "complete", { slug: paid, index: 0 }, student);
  await send(
    400,
    "grant",
    { ...purchase, accountId: recipient(account("two").email).accountId },
    admin,
  );
  await send(200, "grant", purchase, admin);
  assert.match(
    JSON.stringify(
      await (await send(200, "content", { slug: paid }, student)).json(),
    ),
    /Group interview notes/,
  );
  await send(403, "content", { slug: paid }, other);
  await send(400, "complete", { slug: paid, index: 1 }, student);
  await send(200, "complete", { slug: paid, index: 0 }, student);
  await send(400, "complete", { slug: paid, index: 0 }, student);
  await send(200, "revoke", purchase, admin);
  await send(403, "content", { slug: paid }, student);
  await send(200, "enroll", { slug: free }, student);
  await send(200, "content", { slug: free }, student);
  await send(403, "content", { slug: free }, other);
});
test("Only admins can list and decide lecturer requests", async () => {
  const list = { status: "Pending", search: "", page: 0 };
  const applicant = account("newrequest", "Lecturer");
  const { accountId } = await (
    await send(200, "register", { ...applicant, name: "New Request" })
  ).json();
  const target = { accountId, email: applicant.email };
  for (const token of ["", student, owner]) {
    await send(token ? 403 : 401, "requests", list, token);
    await send(token ? 403 : 401, "decline", target, token);
  }
  const res = await send(200, "requests", list, admin);
  assert.match(res.headers.get("cache-control"), /no-store/);
  assert.deepEqual((await res.json()).items, [
    { ...target, name: "New Request", reviewed: null },
  ]);
  await send(409, "decline", { ...target, email: "wrong@example.org" }, admin);
  await send(200, "decline", target, admin);
  await send(409, "approve", target, admin);
  await send(403, "login", applicant);
  assert.equal(
    (
      await (
        await send(
          200,
          "requests",
          { ...list, status: "Declined", search: "newrequest" },
          admin,
        )
      ).json()
    ).total,
    1,
  );
  assert.equal(
    (await (await send(200, "requests", list, admin)).json()).total,
    0,
  );
});
test("Private media, course review, approved revisions and server grading", async () => {
  const upload = (
    cookie,
    name = "notes.txt",
    mime = "text/plain",
    body = "Private notes",
    source = external,
  ) =>
    fetch(origin + "/api/media?name=" + encodeURIComponent(name), {
      method: "POST",
      body,
      headers: { cookie, origin: source, "content-type": mime },
    });
  assert.equal((await upload(student)).status, 403);
  assert.equal((await upload(owner, "../notes.txt")).status, 400);
  assert.equal((await upload(owner, "virus.exe")).status, 400);
  assert.equal(
    (await upload(owner, "notes.pdf", "application/pdf")).status,
    400,
  );
  assert.equal(
    (
      await upload(
        owner,
        "notes.txt",
        "text/plain",
        "text",
        "https://invalid.example",
      )
    ).status,
    403,
  );
  const { asset } = await (await upload(owner)).json();
  assert.ok(asset?.id);
  assert.ok((await (await upload(owner)).json()).reused);
  const media = (cookie, method = "GET") =>
    fetch(origin + "/api/media?id=" + asset.id, {
      method,
      headers: { cookie, origin: external },
    });
  assert.equal((await media(second)).status, 404);
  assert.equal((await media(student)).status, 404);
  const lesson = {
    id: crypto.randomUUID(),
    title: "Practice",
    kind: "Quiz",
    minutes: 5,
    visible: true,
    preview: false,
    required: true,
    release: "",
    url: "",
    body: "Private lecture content",
    resources: [{ id: asset.id, name: asset.name }],
    quiz: {
      pass: 75,
      attempts: 2,
      time: 2,
      questions: [
        {
          id: crypto.randomUUID(),
          type: "Single",
          options: ["left", "right"],
          text: "Which direction?",
          marks: 1,
          correct: [1],
          explanation: "Private key",
        },
      ],
    },
  };
  const draft = {
    title: "Practical course",
    category: "Design",
    level: "Beginner",
    photo: 1181675,
    description: "Learn about visual layouts in depth.",
    details: "Learn <script>alert(1)</script> design",
    subcategory: "Type",
    language: "English",
    outcomes: "Design",
    price: 500,
    discount: 10,
    requirements: "",
    certificate: true,
    minimum: 100,
    pass: 60,
    sequential: true,
    previews: false,
    release: "",
    modules: [
      {
        id: crypto.randomUUID(),
        title: "Typography",
        outcome: "Use fonts",
        lessons: [
          {
            ...lesson,
            id: crypto.randomUUID(),
            kind: "Rich Text Article",
            body: "Getting started",
            resources: [],
            quiz: undefined,
          },
          lesson,
        ],
      },
    ],
  };
  const create = { slug: "", version: 0, draft };
  await send(401, "submit", create);
  for (const actor of [admin, student])
    await send(403, "save-draft", create, actor);
  await send(403, "publish", create, owner);
  await send(403, "submit", create, owner, "https://invalid.example");
  for (const bad of [
    { price: -1 },
    { owner: "guest" },
    { discount: 100 },
    { photo: 0 },
    { modules: [] },
    { modules: [...draft.modules, ...draft.modules] },
    {
      modules: [
        {
          ...draft.modules[0],
          lessons: [
            {
              ...lesson,
              url: "javascript:alert(1)",
              kind: "External Link",
              quiz: undefined,
            },
          ],
        },
      ],
    },
  ])
    await send(
      400,
      "submit",
      { ...create, draft: { ...draft, ...bad } },
      owner,
    );
  await send(400, "save-draft", create, second);
  const { slug, version } = await (
    await send(200, "save-draft", create, owner)
  ).json();
  const ref = { slug, version };
  const details = () =>
    fetch(origin + "/courses/" + slug).then((r) => r.text());
  const editor = (cookie) =>
    fetch(origin + "/dashboard/lecturer/builder/" + slug, {
      headers: { cookie },
    }).then((r) => r.text());
  assert.ok(!(await details()).includes(draft.title));
  assert.ok((await editor(owner)).includes(lesson.body));
  assert.ok(!(await editor(second)).includes(lesson.body));
  assert.equal((await media(owner, "DELETE")).status, 409);
  for (const action of ["submit", "save-draft", "delete-draft", "duplicate"])
    await send(
      403,
      action,
      (action.includes("draft") && action === "delete-draft") ||
        action === "duplicate"
        ? ref
        : { ...ref, draft },
      second,
    );
  await send(200, "submit", { ...ref, draft }, owner);
  await send(409, "save-draft", { slug, version: 2, draft }, owner);
  await send(404, "enroll", { slug }, student);
  const decision = { slug, version: 2, decision: "Published", feedback: "" };
  await send(403, "review-course", decision, owner);
  await send(403, "review-queue", {}, student);
  const queue = await (await send(200, "review-queue", {}, admin)).json();
  assert.ok(!queue.items[0].draft.details.includes("script"));
  await send(
    200,
    "review-course",
    { ...decision, decision: "Changes Requested", feedback: "Please revise" },
    admin,
  );
  assert.ok((await editor(owner)).includes("Please revise"));
  await send(200, "save-draft", { slug, version: 3, draft }, owner);
  await send(200, "submit", { slug, version: 4, draft }, owner);
  await send(409, "review-course", decision, admin);
  await send(200, "review-course", { ...decision, version: 5 }, admin);
  const html = await details();
  assert.ok(
    html.includes(draft.title) &&
      !html.includes(lesson.body) &&
      !html.includes("Private key"),
  );
  await send(403, "enroll", { slug }, student);
  await send(403, "content", { slug }, student);
  assert.equal((await media(student)).status, 404);
  const purchase = { slug, ...recipient(account("one").email) };
  await send(200, "grant", purchase, admin);
  const opening = await (await send(200, "content", { slug }, student)).text();
  assert.ok(
    opening.includes("Getting started") && !opening.includes(lesson.body),
  );
  assert.equal((await media(student)).status, 404);
  await send(403, "lesson-complete", { slug, lesson: lesson.id }, student);
  await send(
    200,
    "lesson-complete",
    { slug, lesson: draft.modules[0].lessons[0].id },
    student,
  );
  const value = await (await send(200, "content", { slug }, student)).text();
  assert.ok(
    value.includes(lesson.body) &&
      !value.includes("correct") &&
      !value.includes("Private key"),
  );
  assert.equal((await media(student)).status, 200);
  await send(403, "complete", { slug, index: 0 }, student);
  const exam = { slug, lesson: lesson.id };
  await send(400, "assess", { ...exam, answers: [[1]] }, student);
  await send(200, "assess", exam, student);
  await send(200, "assess", { ...exam, answers: [[1]] }, student);
  await send(200, "complete", { slug, index: 0 }, student);
  await send(
    409,
    "save-draft",
    { slug, version: 6, draft: { ...draft, price: 100 } },
    owner,
  );
  await send(409, "delete-draft", { slug, version: 6 }, owner);
  await send(
    200,
    "save-draft",
    { slug, version: 6, draft: { ...draft, title: "Not live yet" } },
    owner,
  );
  assert.ok(!(await details()).includes("Not live yet"));
  await send(403, "archive", { slug, version: 7 }, second);
  await send(200, "archive", { slug, version: 7 }, owner);
  assert.ok(!(await details()).includes(draft.title));
  await send(200, "content", { slug }, student);
  await send(404, "enroll", { slug }, other);
  await send(200, "revoke", purchase, admin);
  await send(404, "content", { slug }, student);
  assert.equal((await media(student)).status, 404);
  await send(200, "restore", { slug, version: 8 }, owner);
  const copy = await (
    await send(200, "duplicate", { slug, version: 9 }, owner)
  ).json();
  await send(200, "delete-draft", { slug: copy.slug, version: 1 }, owner);
});
test("Rate limits, logout, idle and absolute expiry", async () => {
  for (let i = 0; i < 8; i++) await send(401, "login", account("unknown"));
  await send(429, "login", account("unknown"));
  await send(200, "logout", {}, student);
  await send(401, "content", { slug: free }, student);
  db.prepare(
    "UPDATE sessions SET idle=0 WHERE uid=(SELECT id FROM users WHERE email=?)",
  ).run(account("two").email);
  await send(401, "enroll", { slug: free }, other);
  db.prepare("UPDATE sessions SET expires=0").run();
  await send(401, "approve", { ...recipient(account("a").email) }, admin);
});
