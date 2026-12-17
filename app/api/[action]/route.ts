import { trusted } from "@/lib/server/origin";
import { advance, canComplete, content, assess } from "@/lib/server/delivery";
import { writeCourse, courseBySlug, review } from "@/lib/server/builder";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  Actor,
  Busy,
  localDemo,
  cookieName,
  cookieOptions,
  db,
  derive,
  digest,
  identify,
  lifetime,
  limit,
  session,
} from "@/lib/server/store";
import { courses } from "@/lib/courses";
import { exercises } from "@/lib/server/exercises";
import { enrolled } from "@/lib/server/catalog";

const email = z.string().trim().toLowerCase().max(254).email();
const password = z.string().max(128).min(1);
const login = z.strictObject({
  email,
  password,
  role: z.enum(["Student", "Lecturer", "Admin"]),
});
const signup = login.extend({
  role: z.enum(["Student", "Lecturer"]),
  password: password.refine((p) => Array.from(p.trim()).length >= 15),
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\p{Cc}\p{Cf}]+$/u),
});
const target = z.strictObject({ slug: z.string().max(120) });
const recipient = { email, accountId: z.string().uuid() };
const manage = target.extend(recipient);
function send(data: object, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const error = (status: number, message: string) =>
  send({ error: message }, status);
const invalid = () => error(400, "Check your entries and try again.");
const forbidden = () => error(403, "Access denied.");
const slow = () => error(429, "Too many requests. Please try again later.");
async function read(req: NextRequest, max = 8192) {
  const reader = req.body?.getReader();
  if (!reader) return;
  let size = 0;
  const chunks = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return;
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function auth(action: string, data: unknown, previous: string) {
  const parsed = (action === "register" ? signup : login).safeParse(data);
  if (!parsed.success) return invalid();
  const { email, password, role } = parsed.data;
  if (!limit("auth:" + email, 8, 900) || !limit("auth-global", 60, 60))
    return slow();
  let id: string;
  if (action === "register") {
    const user = signup.parse(data);
    id = randomUUID();
    const { hash } = await derive(password);
    const result = db()
      .prepare(
        "INSERT INTO users VALUES(?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
      )
      .run(
        id,
        email,
        user.name,
        hash,
        role === "Lecturer" ? "Pending" : "Student",
      );
    if (!result.changes)
      return error(409, "Unable to register. Try signing in instead.");
  } else {
    const row = db()
      .prepare("SELECT id,role,hash FROM users WHERE email=?")
      .get(email) as (Actor & { hash: string }) | undefined;
    const { matches } = await derive(password, row?.hash);
    if (
      !row ||
      !matches ||
      (row.role === "Pending" ? "Lecturer" : row.role) !== role
    )
      return error(401, "Check your email, password and account type.");
    if (row.role === "Pending")
      return error(
        403,
        db()
          .prepare(
            "SELECT 1 FROM lecturer_reviews WHERE uid=? AND decision='Declined'",
          )
          .get(row.id)
          ? "Your lecturer request was declined. Contact OpenLearn for assistance."
          : "Your lecturer request is awaiting approval.",
      );
    id = row.id;
  }
  if (action === "register" && role === "Lecturer")
    return send({ pending: true, accountId: id });
  const response = send({ ok: true });
  response.cookies.set(cookieName, session(id, previous), {
    ...cookieOptions,
    maxAge: lifetime,
  });
  return response;
}
function admin(action: string, data: unknown, reviewer: string) {
  if (action === "requests") {
    const parsed = z
      .strictObject({
        page: z.number().int().min(0).max(100000),
        status: z.enum(["Pending", "Approved", "Declined"]),
        search: z.string().trim().max(254),
      })
      .safeParse(data);
    if (!parsed.success) return invalid();
    const { page, status, search } = parsed.data;
    const view =
      " FROM users u LEFT JOIN lecturer_reviews r ON r.uid=u.id WHERE u.role IN ('Pending','Lecturer')";
    const state =
      "CASE WHEN u.role='Lecturer' THEN 'Approved' WHEN r.decision='Declined' THEN 'Declined' ELSE 'Pending' END";
    const totals = db()
      .prepare(
        "SELECT " +
          state +
          " AS status, count(*) AS n" +
          view +
          " GROUP BY status",
      )
      .all() as { status: string; n: number }[];
    const where =
      view +
      " AND " +
      state +
      "=? AND instr(lower(u.name || ' ' || u.email || ' ' || u.id),lower(?))>0";
    const total = db()
      .prepare("SELECT count(*) AS n" + where)
      .get(status, search) as { n: number };
    const rows = db()
      .prepare(
        "SELECT u.id,u.email,u.name,r.reviewed" +
          where +
          " ORDER BY coalesce(r.reviewed,0) DESC,u.rowid DESC LIMIT 20 OFFSET ?",
      )
      .all(status, search, page * 20) as {
      id: string;
      name: string;
      email: string;
      reviewed: number | null;
    }[];
    return send({
      counts: Object.fromEntries(totals.map((t) => [t.status, t.n])),
      total: total.n,
      items: rows.map(({ id, email, name, reviewed }) => ({
        accountId: id,
        email,
        name,
        reviewed,
      })),
    });
  }
  if (action === "approve" || action === "decline") {
    const parsed = z.strictObject(recipient).safeParse(data);
    if (!parsed.success) return invalid();
    const { email, accountId } = parsed.data;
    const decide = db().transaction(() => {
      const result = db()
        .prepare(
          "INSERT OR IGNORE INTO lecturer_reviews(uid,reviewer,decision,reviewed) SELECT id,?,?,? FROM users WHERE id=? AND email=? AND role='Pending'",
        )
        .run(
          reviewer,
          action === "approve" ? "Approved" : "Declined",
          Date.now(),
          accountId,
          email,
        );
      if (!result.changes) return false;
      if (action === "approve")
        db()
          .prepare(
            "UPDATE users SET role='Lecturer' WHERE id=? AND role='Pending'",
          )
          .run(accountId);
      return true;
    });
    return decide()
      ? send({ ok: true })
      : error(409, "This request is no longer pending. Refresh the list.");
  }
  const parsed = manage.safeParse(data);
  if (!parsed.success) return invalid();
  const { slug, email: address } = parsed.data;
  const c =
    courses.find((c) => c.slug === slug) ??
    courseBySlug(slug, action === "revoke" ? parsed.data.accountId : undefined);
  const user = db()
    .prepare("SELECT id,role FROM users WHERE email=? AND id=?")
    .get(address, parsed.data.accountId) as Actor | undefined;
  if (!c || !user) return invalid();
  if (
    action === "assign" &&
    user.role === "Lecturer" &&
    courses.some((course) => course.slug === slug)
  ) {
    db()
      .prepare(
        "INSERT INTO courses(slug,owner) VALUES(?,?) ON CONFLICT(slug) DO UPDATE SET owner=excluded.owner",
      )
      .run(slug, user.id);
  } else if (action === "grant" && user.role === "Student" && c.price) {
    db()
      .prepare(
        "INSERT INTO enrollments(uid,slug,paid,updated) VALUES(?,?,1,?) ON CONFLICT(uid,slug) DO UPDATE SET paid=1",
      )
      .run(user.id, slug, Date.now());
  } else if (action === "revoke" && user.role === "Student") {
    db()
      .prepare("DELETE FROM enrollments WHERE uid=? AND slug=?")
      .run(user.id, slug);
  } else return invalid();
  return send({ ok: true });
}
async function handle(req: NextRequest, action: string) {
  if (!trusted(req)) return forbidden();
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return error(415, "JSON required.");
  if (!limit("global", 600, 60)) return slow();
  const building = [
    "save-draft",
    "publish",
    "submit",
    "duplicate",
    "withdraw",
    "archive",
    "delete-draft",
    "restore",
  ].includes(action);
  const token = req.cookies.get(cookieName)?.value ?? "";
  if (building) {
    const actor = identify(token);
    if (!actor) return error(401, "Sign in to continue.");
    if (actor.role !== "Lecturer") return forbidden();
    if (!limit("builder:" + actor.id, 40, 60)) return slow();
  }
  const data = await read(req, building ? 2100000 : 8192).catch(
    () => undefined,
  );
  if (!data) return invalid();
  if (action === "demo") {
    if (!localDemo) return forbidden();
    const input = z
      .strictObject({ role: z.enum(["Student", "Lecturer", "Admin"]) })
      .safeParse(data);
    if (!input.success) return invalid();
    if (!limit("demo", 30, 60)) return slow();
    const role = input.data.role;
    const id = "demo-" + role.toLowerCase();
    db()
      .prepare(
        "INSERT OR IGNORE INTO users(id,email,name,hash,role) VALUES(?,?,?,?,?)",
      )
      .run(
        id,
        id + "@example.invalid",
        role === "Admin"
          ? "Demo Administrator"
          : role === "Lecturer"
            ? "Anjali Fernando"
            : "Alex Perera",
        "disabled",
        role,
      );
    if (
      !db()
        .prepare("SELECT 1 FROM users WHERE id=? AND role=? AND hash=?")
        .get(id, role, "disabled")
    )
      return forbidden();
    const response = send({ ok: true });
    response.cookies.set(cookieName, session(id, token), {
      ...cookieOptions,
      maxAge: lifetime,
    });
    return response;
  }
  if (localDemo && (action === "login" || action === "register"))
    return forbidden();
  if (action === "login" || action === "register")
    return auth(action, data, token);
  const user = identify(token);
  if (!user) return error(401, "Sign in to continue.");
  if (action === "logout") {
    db().prepare("DELETE FROM sessions WHERE token=?").run(digest(token));
    const response = send({ ok: true });
    response.cookies.set(cookieName, "", { ...cookieOptions, maxAge: 0 });
    return response;
  }
  if (!limit("user:" + user.id, 120, 60)) return slow();
  if (
    ["requests", "approve", "decline", "assign", "grant", "revoke"].includes(
      action,
    )
  )
    return user.role === "Admin"
      ? action === "grant"
        ? db()
            .transaction(() => admin(action, data, user.id))
            .immediate()
        : admin(action, data, user.id)
      : forbidden();
  if (
    action === "review-course" ||
    action === "review-queue" ||
    action === "assess"
  ) {
    const result =
      action === "assess" ? assess(user, data) : review(user, action, data);
    return send(result.data, result.status);
  }
  if (action === "lesson-complete")
    return advance(user, data)
      ? send({ ok: true })
      : error(403, "This lesson is unavailable or requires a passing score.");
  if (building) {
    const response = writeCourse(user, action, data);
    return send(response.data, response.status);
  }
  if (action === "edit") {
    if (user.role !== "Lecturer") return forbidden();
    const parsed = target
      .extend({
        description: z
          .string()
          .trim()
          .min(10)
          .max(600)
          .regex(/^[^\p{Cf}]+$/u),
        expected: z.string().max(600).optional(),
      })
      .safeParse(data);
    if (!parsed.success) return invalid();
    const { slug, description, expected } = parsed.data;
    const course = courses.find((c) => c.slug === slug);
    if (!course) return forbidden();
    const changed = db()
      .prepare(
        "UPDATE courses SET description=? WHERE slug=? AND owner=? AND (? IS NULL OR COALESCE(description,?)=?)",
      )
      .run(
        description,
        slug,
        user.id,
        expected ?? null,
        course.description,
        expected ?? null,
      );
    if (changed.changes) return send({ ok: true });
    if (
      !db()
        .prepare("SELECT 1 FROM courses WHERE slug=? AND owner=?")
        .get(slug, user.id)
    )
      return forbidden();
    return error(
      409,
      "This description changed. Refresh the page before editing again.",
    );
  }
  if (user.role !== "Student") return forbidden();
  const parsed = (
    action === "complete"
      ? target.extend({ index: z.number().int().min(0).max(150) })
      : target
  ).safeParse(data);
  if (!parsed.success) return invalid();
  const { slug } = parsed.data;
  const c =
    courses.find((c) => c.slug === slug) ??
    courseBySlug(slug, action === "enroll" ? undefined : user.id);
  if (!c) return error(404, "Course unavailable.");
  if (action === "enroll") {
    if (c.price)
      return error(403, "This course requires confirmed paid access.");
    const inserted = db()
      .prepare(
        "INSERT INTO enrollments(uid,slug,updated) SELECT ?,?,? WHERE ?=1 OR EXISTS(SELECT 1 FROM authored WHERE slug=? AND status='Published' AND price=0) ON CONFLICT DO NOTHING",
      )
      .run(
        user.id,
        slug,
        Date.now(),
        Number(courses.some((item) => item.slug === slug)),
        slug,
      );
    if (
      !inserted.changes &&
      !enrolled(user.id).some((row) => row.slug === slug)
    )
      return forbidden();
    return send({ ok: true });
  }
  if (action === "preview")
    return send(content(user.id, slug, true) ?? { units: [] });
  const row = enrolled(user.id).find((r) => r.slug === slug);
  if (!row) return forbidden();
  if (action === "content")
    return send({
      ...(Object.hasOwn(exercises, slug)
        ? { assignments: exercises[slug] }
        : content(user.id, slug)),
      progress: row.progress,
    });
  if (
    action === "complete" &&
    "index" in parsed.data &&
    parsed.data.index === row.progress &&
    row.progress < c.modules.length
  ) {
    if (
      !Object.hasOwn(exercises, slug) &&
      !canComplete(user.id, slug, row.progress)
    )
      return error(
        403,
        "Finish required lessons in order, pass assessments and check release dates.",
      );
    const updated = db()
      .prepare(
        "UPDATE enrollments SET progress=progress+1,updated=? WHERE uid=? AND slug=? AND progress=? AND (paid=1 OR ?=0)",
      )
      .run(Date.now(), user.id, slug, row.progress, c.price);
    if (updated.changes) return send({ progress: row.progress + 1 });
  }
  return invalid();
}
export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ action: string }> },
) {
  try {
    return await handle(req, (await ctx.params).action);
  } catch (e) {
    if (e instanceof Busy) return slow();
    return error(500, "Request failed. Please try again.");
  }
}
