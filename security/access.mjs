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
test("Builder ownership, private drafts, version conflicts, paid access and archive", async () => {
  const draft = {
    title: "Practical course",
    category: "Design",
    level: "Beginner",
    photo: 1181675,
    description: "Learn about visual layouts in depth.",
    price: 500,
    requirements: "",
    modules: [
      {
        id: "ad7a107d-7454-49ef-a186-d107d9d84968",
        title: "Typography",
        outcome: "Use fonts",
        body: "Private lecture content",
        exercise: "Private assignment instructions",
        minutes: 25,
      },
    ],
  };
  const create = { draft, slug: "", version: 0 };
  await send(401, "publish", create);
  for (const actor of [student, admin])
    await send(403, "save-draft", create, actor);
  await send(403, "publish", create, owner, "https://invalid.example");
  for (const bad of [
    { owner: "other" },
    { price: -1 },
    { photo: 0 },
    { modules: [] },
    { modules: [...draft.modules, ...draft.modules] },
  ])
    await send(
      400,
      "publish",
      { ...create, draft: { ...draft, ...bad } },
      owner,
    );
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
  assert.ok((await editor(owner)).includes(draft.modules[0].body));
  assert.ok(!(await editor(second)).includes(draft.modules[0].body));
  await send(403, "save-draft", { ...ref, draft }, second);
  await send(403, "delete-draft", ref, second);
  await send(403, "publish", { ...ref, draft }, second);
  await send(404, "enroll", { slug }, student);
  await send(200, "publish", { ...ref, draft }, owner);
  await send(409, "save-draft", { ...ref, draft }, owner);
  const html = await details();
  assert.ok(
    html.includes(draft.title) &&
      !html.includes(draft.modules[0].body) &&
      !html.includes(draft.modules[0].exercise),
  );
  await send(403, "enroll", { slug }, student);
  await send(403, "content", { slug }, student);
  const purchase = { slug, ...recipient(account("one").email) };
  await send(200, "grant", purchase, admin);
  assert.match(
    JSON.stringify(
      await (await send(200, "content", { slug }, student)).json(),
    ),
    /Private lecture content/,
  );
  await send(
    409,
    "publish",
    { slug, version: 2, draft: { ...draft, price: 0 } },
    owner,
  );
  await send(409, "delete-draft", { slug, version: 2 }, owner);
  await send(
    200,
    "save-draft",
    { slug, version: 2, draft: { ...draft, title: "Not live yet" } },
    owner,
  );
  assert.ok(!(await details()).includes("Not live yet"));
  await send(403, "archive", { slug, version: 3 }, second);
  await send(200, "archive", { slug, version: 3 }, owner);
  assert.ok(!(await details()).includes(draft.title));
  await send(200, "content", { slug }, student);
  await send(404, "enroll", { slug }, other);
  await send(200, "revoke", purchase, admin);
  await send(404, "content", { slug }, student);
  await send(
    200,
    "publish",
    { slug, version: 4, draft: { ...draft, price: 0 } },
    owner,
  );
  await send(200, "enroll", { slug }, student);
  await send(200, "complete", { slug, index: 0 }, student);
  await send(403, "restore", { slug, version: 5 }, second);
  await send(200, "restore", { slug, version: 5 }, owner);
  const disposable = await (
    await send(200, "save-draft", create, owner)
  ).json();
  await send(200, "delete-draft", { slug: disposable.slug, version: 1 }, owner);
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
